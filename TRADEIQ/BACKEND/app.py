import json
import logging
import math
import os
import threading
import time
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
import mysql.connector
import pyotp
import requests
import yfinance as yf
from dotenv import load_dotenv
from flask import (
    Flask,
    Response,
    jsonify,
    request,
    send_file,
    send_from_directory,
    stream_with_context
)
from flask_cors import CORS
from SmartApi.smartConnect import SmartConnect
from SmartApi.smartWebSocketV2 import SmartWebSocketV2


BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FRONTEND_DIR = os.path.join(BASE_DIR, "FROUNTEND")

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
CORS(app)


# Stock symbols
STOCKS = {
    "NIFTY 50": "^NSEI",
    "SENSEX": "^BSESN",
    "RELIANCE": "RELIANCE.NS",
    "TCS": "TCS.NS",
    "INFY": "INFY.NS",
    "HDFC BANK": "HDFCBANK.NS",
    "ICICI BANK": "ICICIBANK.NS",
    "SBIN": "SBIN.NS",
    "HINDUSTAN UNILEVER": "HINDUNILVR.NS",
    "WIPRO": "WIPRO.NS",
    "ITC": "ITC.NS",
    "AXIS BANK": "AXISBANK.NS",
    "KOTAK MAHINDRA BANK": "KOTAKBANK.NS",
    "LARSEN & TOUBRO": "LT.NS"
}

ANGELONE_TOKENS = {
    "NIFTY 50": (1, "99926000"),
    "SENSEX": (3, "99919000"),
    "RELIANCE": (1, "2885"),
    "TCS": (1, "11536"),
    "INFY": (1, "1594"),
    "HDFC BANK": (1, "1333"),
    "ICICI BANK": (1, "4963"),
    "SBIN": (1, "3045"),
    "HINDUSTAN UNILEVER": (1, "1394"),
    "WIPRO": (1, "3787"),
    "ITC": (1, "1660"),
    "AXIS BANK": (1, "5900"),
    "KOTAK MAHINDRA BANK": (1, "1922"),
    "LARSEN & TOUBRO": (1, "11483")
}
TOKEN_TO_STOCK = {
    token: name
    for name, (_, token) in ANGELONE_TOKENS.items()
}
FRONTEND_SYMBOLS = {
    "NIFTY 50": "NIFTY 50",
    "SENSEX": "SENSEX",
    "RELIANCE": "RELIANCE",
    "TCS": "TCS",
    "INFY": "INFY",
    "HDFC BANK": "HDFCBANK",
    "ICICI BANK": "ICICIBANK",
    "SBIN": "SBIN",
    "HINDUSTAN UNILEVER": "HINDUNILVR",
    "WIPRO": "WIPRO",
    "ITC": "ITC",
    "AXIS BANK": "AXISBANK",
    "KOTAK MAHINDRA BANK": "KOTAKBANK",
    "LARSEN & TOUBRO": "LT"
}

quote_condition = threading.Condition()
feed_start_lock = threading.Lock()
feed_started = False
feed_state = "not_configured"
feed_message = ""
quote_version = 0
latest_event = (
    "status",
    {"live": False, "message": "Waiting for feed setup."}
)
live_quotes = {}
order_book_lock = threading.Lock()
order_book_orders = []
order_book_trades = []
next_order_id = 1


def set_feed_status(state, message):
    global feed_state, quote_version, latest_event

    with quote_condition:
        feed_state = state
        quote_version += 1
        latest_event = (
            "status",
            {"live": state == "live", "message": message}
        )
        quote_condition.notify_all()


def get_db_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "localhost"),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "tradeiq")
    )


@app.route("/api/database/health")
def database_health():
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        return jsonify({"connected": True}), 200
    except mysql.connector.Error as error:
        logger.warning("Database health check failed: %s", error)
        return jsonify({
            "connected": False,
            "error": "Unable to connect to the configured database."
        }), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


def process_market_ticks(ticks):
    global feed_state, quote_version, latest_event

    if isinstance(ticks, dict):
        ticks = [ticks]

    changed = False

    with quote_condition:
        for tick in ticks:
            token = str(tick.get("token", "")).strip()
            name = TOKEN_TO_STOCK.get(token)
            if not name:
                continue

            price = float(tick.get("last_traded_price", 0)) / 100
            previous_close = float(tick.get("closed_price", 0)) / 100
            if price <= 0:
                continue

            change = price - previous_close
            change_percent = (
                (change / previous_close) * 100
                if previous_close
                else 0
            )
            live_quotes[name] = {
                "name": name,
                "symbol": STOCKS[name],
                "frontendSymbol": FRONTEND_SYMBOLS[name],
                "price": round(price, 2),
                "change": round(change, 2),
                "changePercent": round(change_percent, 2),
                "status": "success",
                "source": "Angel One SmartAPI"
            }
            changed = True

        if changed:
            feed_state = "live"
            quote_version += 1
            latest_event = ("quotes", get_live_snapshot())
            quote_condition.notify_all()


def get_live_snapshot():
    return [
        live_quotes.get(name, {
            "name": name,
            "symbol": STOCKS[name],
            "frontendSymbol": FRONTEND_SYMBOLS[name],
            "price": 0,
            "change": 0,
            "changePercent": 0,
            "status": "loading",
            "source": "Angel One SmartAPI"
        })
        for name in STOCKS
    ]


def credentials_configured():
    return all(os.getenv(key) for key in (
        "ANGELONE_API_KEY",
        "ANGELONE_CLIENT_CODE",
        "ANGELONE_PIN",
        "ANGELONE_TOTP_SECRET"
    ))


def run_angelone_feed():
    credentials = {
        "api_key": os.environ["ANGELONE_API_KEY"],
        "client_code": os.environ["ANGELONE_CLIENT_CODE"],
        "pin": os.environ["ANGELONE_PIN"],
        "totp_secret": os.environ["ANGELONE_TOTP_SECRET"]
    }

    while True:
        try:
            set_feed_status(
                "connecting",
                "Signing in to Angel One SmartAPI..."
            )
            client = SmartConnect(api_key=credentials["api_key"])
            session = client.generateSession(
                credentials["client_code"],
                credentials["pin"],
                pyotp.TOTP(credentials["totp_secret"]).now()
            )
            if not session.get("status"):
                raise RuntimeError(
                    session.get("message", "SmartAPI login failed")
                )

            auth_token = session["data"]["jwtToken"]
            feed_token = client.getfeedToken()
            socket = SmartWebSocketV2(
                auth_token,
                credentials["api_key"],
                credentials["client_code"],
                feed_token,
                max_retry_attempt=5,
                retry_strategy=1
            )

            def on_open(_):
                set_feed_status(
                    "subscribing",
                    "Connected; subscribing to live prices..."
                )
                token_groups = {}
                for exchange_type, token in ANGELONE_TOKENS.values():
                    token_groups.setdefault(exchange_type, []).append(token)
                socket.subscribe(
                    "tradeiq001",
                    SmartWebSocketV2.SNAP_QUOTE,
                    [
                        {"exchangeType": exchange_type, "tokens": tokens}
                        for exchange_type, tokens in token_groups.items()
                    ]
                )

            socket.on_open = on_open
            socket.on_data = lambda _, ticks: process_market_ticks(ticks)
            socket.on_error = lambda _, error: logger.error(
                "Angel One WebSocket error: %s", error
            )
            socket.on_close = lambda _: set_feed_status(
                "reconnecting", "Live feed disconnected; reconnecting..."
            )
            socket.connect()
        except Exception as error:
            logger.exception("Angel One live feed failed: %s", error)
            set_feed_status(
                "reconnecting",
                "Angel One connection failed; retrying..."
            )
            time.sleep(10)


def start_market_feed():
    global feed_started

    if not credentials_configured():
        set_feed_status(
            "not_configured",
            "Live prices need Angel One credentials in BACKEND/.env."
        )
        return False

    with feed_start_lock:
        if not feed_started:
            feed_started = True
            threading.Thread(
                target=run_angelone_feed,
                name="angelone-market-feed",
                daemon=True
            ).start()
    return True


def get_stock_data(name, symbol):

    try:
        ticker = yf.Ticker(symbol)

        # Yahoo Finance provides intraday candles, not an exchange tick feed.
        data = ticker.history(period="5d", interval="1m")

        if data.empty:
            return {
                "name": name,
                "frontendSymbol": FRONTEND_SYMBOLS[name],
                "price": 0,
                "change": 0,
                "changePercent": 0,
                "status": "error"
            }

        # Latest available intraday price
        current_price = float(data["Close"].iloc[-1])

        # Compare against the last available price from the previous session.
        latest_session = data.index[-1].date()
        previous_session = data.loc[
            data.index.date < latest_session,
            "Close"
        ]

        if not previous_session.empty:
            previous_price = float(previous_session.iloc[-1])
        else:
            daily_data = ticker.history(period="5d", interval="1d")
            previous_daily = daily_data.loc[
                daily_data.index.date < latest_session,
                "Close"
            ]
            previous_price = (
                float(previous_daily.iloc[-1])
                if not previous_daily.empty
                else current_price
            )

        # Calculate change
        change = current_price - previous_price

        # Calculate percentage change
        if previous_price != 0:
            change_percent = (change / previous_price) * 100
        else:
            change_percent = 0

        return {
            "name": name,
            "symbol": symbol,
            "frontendSymbol": FRONTEND_SYMBOLS[name],
            "price": round(current_price, 2),
            "change": round(change, 2),
            "changePercent": round(change_percent, 2),
            "status": "success",
            "source": "Yahoo Finance (delayed)"
        }

    except Exception as e:

        return {
            "name": name,
            "symbol": symbol,
            "frontendSymbol": FRONTEND_SYMBOLS[name],
            "price": 0,
            "change": 0,
            "changePercent": 0,
            "status": "error",
            "message": str(e)
        }


def get_order_book_snapshot(stock=None):
    buy_orders = sorted(
        (
            order.copy() for order in order_book_orders
            if order["side"] == "BUY"
            and (stock is None or order["stock"] == stock)
        ),
        key=lambda order: (-order["price"], order["createdAt"])
    )
    sell_orders = sorted(
        (
            order.copy() for order in order_book_orders
            if order["side"] == "SELL"
            and (stock is None or order["stock"] == stock)
        ),
        key=lambda order: (order["price"], order["createdAt"])
    )
    trades = [
        trade.copy() for trade in order_book_trades
        if stock is None or trade["stock"] == stock
    ]
    return {
        "buyOrders": buy_orders,
        "sellOrders": sell_orders,
        "trades": list(reversed(trades[-20:]))
    }


def match_order(stock, side, price, quantity):
    global next_order_id

    with order_book_lock:
        incoming = {
            "id": next_order_id,
            "stock": stock,
            "side": side,
            "price": price,
            "quantity": quantity,
            "remaining": quantity,
            "createdAt": time.time()
        }
        next_order_id += 1

        opposing_side = "SELL" if side == "BUY" else "BUY"
        candidates = [
            order for order in order_book_orders
            if order["stock"] == stock
            and order["side"] == opposing_side
            and (
                order["price"] <= price
                if side == "BUY"
                else order["price"] >= price
            )
        ]
        candidates.sort(key=lambda order: (
            order["price"] if side == "BUY" else -order["price"],
            order["createdAt"]
        ))

        fills = []
        for resting_order in candidates:
            if incoming["remaining"] == 0:
                break

            filled_quantity = min(
                incoming["remaining"], resting_order["remaining"]
            )
            incoming["remaining"] -= filled_quantity
            resting_order["remaining"] -= filled_quantity
            trade = {
                "stock": stock,
                "price": resting_order["price"],
                "quantity": filled_quantity,
                "buyOrderId": (
                    incoming["id"] if side == "BUY" else resting_order["id"]
                ),
                "sellOrderId": (
                    incoming["id"] if side == "SELL" else resting_order["id"]
                ),
                "createdAt": time.time()
            }
            fills.append(trade)
            order_book_trades.append(trade)

        order_book_orders[:] = [
            order for order in order_book_orders if order["remaining"] > 0
        ]
        if incoming["remaining"] > 0:
            order_book_orders.append(incoming)

        return {
            "fills": fills,
            "remaining": incoming["remaining"],
            **get_order_book_snapshot(stock)
        }


@app.route("/")
def home():
    login_path = os.path.join(FRONTEND_DIR, "index.HTML")
    if os.path.exists(login_path):
        return send_file(login_path)

    return jsonify({
        "message": "Stock Trading API is running"
    })


@app.route("/pdfs/technical-candle")
def technical_candle_pdf():
    pdf_path = os.path.join(BASE_DIR, "static", "pdfs", "technial candle.pdf")
    return send_file(pdf_path, mimetype="application/pdf")


@app.route("/api/news")
def get_market_news():
    api_key = os.getenv("GNEWS_API_KEY")
    category_queries = {
        "banking-finance": "India banking finance banks RBI lenders",
        "technology-it": "India technology IT software Infosys TCS Wipro",
        "commodities": "India commodities gold silver crude oil prices",
        "global-markets": "global international stock markets India",
        "economy-policy": "India economy inflation GDP budget tax policy RBI SEBI",
        "companies-earnings": "India companies corporate earnings quarterly results",
        "markets": "India stock share market NIFTY SENSEX NSE BSE"
    }
    category = request.args.get("category")
    if category and category not in category_queries:
        return jsonify({"error": "Choose a valid news category."}), 400

    try:
        if category:
            query = category_queries[category]
            if not api_key:
                response = requests.get(
                    "https://news.google.com/rss/search",
                    params={
                        "q": query,
                        "hl": "en-IN",
                        "gl": "IN",
                        "ceid": "IN:en"
                    },
                    timeout=15
                )
                response.raise_for_status()
                feed = ET.fromstring(response.content)
                return jsonify([
                    {
                        "title": item.findtext("title", default="").strip(),
                        "description": strip_news_markup(
                            item.findtext("description", default="")
                        ),
                        "url": item.findtext("link", default="").strip(),
                        "source": {
                            "name": item.findtext(
                                "source",
                                default="Market news"
                            ).strip()
                        }
                    }
                    for item in feed.findall(".//item")[:5]
                ])

            response = requests.get(
                "https://gnews.io/api/v4/search",
                params={
                    "q": query,
                    "lang": "en",
                    "country": "in",
                    "category": "business",
                    "max": 5,
                    "apikey": api_key
                },
                timeout=15
            )
            response.raise_for_status()
            data = response.json()
            return jsonify(data.get("articles", [])[:5])

        if not api_key:
            response = requests.get(
                "https://news.google.com/rss/search?q=Indian+stock+market+OR+NIFTY+OR+SENSEX&hl=en-IN&gl=IN&ceid=IN%3Aen",
                timeout=15
            )
            response.raise_for_status()
            feed = ET.fromstring(response.content)
            articles = []
            for item in feed.findall(".//item")[:10]:
                articles.append({
                    "title": item.findtext("title", default="").strip(),
                    "description": item.findtext("description", default="").strip(),
                    "url": item.findtext("link", default="").strip(),
                    "source": {
                        "name": item.findtext("source", default="Market news").strip()
                    }
                })
            return jsonify(articles)

        response = requests.get(
            "https://gnews.io/api/v4/search",
            params={
                "q": "Indian stock market OR NIFTY OR SENSEX",
                "lang": "en",
                "country": "in",
                "category": "business",
                "max": 10,
                "apikey": api_key
            },
            timeout=15
        )
        response.raise_for_status()
        data = response.json()
        return jsonify(data.get("articles", []))
    except (requests.RequestException, ValueError, ET.ParseError):
        logger.exception("Market news request failed")
        return jsonify({
            "error": "Unable to fetch news. Please try again later."
        }), 502


class NewsMarkupStripper(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.text_parts = []
        self.ignored_tag = None

    def handle_starttag(self, tag, _):
        if tag in ("script", "style"):
            self.ignored_tag = tag

    def handle_endtag(self, tag):
        if tag == self.ignored_tag:
            self.ignored_tag = None

    def handle_data(self, data):
        if self.ignored_tag is None:
            self.text_parts.append(data)


def strip_news_markup(value):
    parser = NewsMarkupStripper()
    parser.feed(value or "")
    return " ".join(" ".join(parser.text_parts).split())


@app.route("/pdfs/<path:filename>")
def learning_pdf(filename):
    pdf_directory = os.path.join(BASE_DIR, "static", "pdfs")
    return send_from_directory(
        pdf_directory,
        filename,
        mimetype="application/pdf"
    )


@app.route("/api/stocks")
def get_stocks():

    if start_market_feed():
        return jsonify(get_live_snapshot())

    result = []

    for name, symbol in STOCKS.items():

        stock = get_stock_data(name, symbol)

        result.append(stock)

    return jsonify(result)


@app.route("/api/market")
def get_market():
    stocks = get_live_snapshot() if start_market_feed() else [
        get_stock_data(name, symbol)
        for name, symbol in STOCKS.items()
    ]
    return jsonify([
        {
            "name": stock["name"],
            "symbol": FRONTEND_SYMBOLS[stock["name"]],
            "price": stock["price"],
            "change": stock["changePercent"],
            "status": stock["status"]
        }
        for stock in stocks
    ])


@app.route("/api/stream")
def stream_stocks():
    has_live_feed = start_market_feed()

    def event_stream():
        last_version = -1

        if not has_live_feed:
            yield "event: status\ndata: " + json.dumps({
                "live": False,
                "message": feed_message or (
                    "Live prices need Angel One credentials in BACKEND/.env."
                )
            }) + "\n\n"

        while True:
            with quote_condition:
                if quote_version == last_version:
                    quote_condition.wait(timeout=15)

                if quote_version != last_version:
                    last_version = quote_version
                    event_name, payload = latest_event
                else:
                    event_name = None
                    payload = None

            if event_name:
                yield f"event: {event_name}\ndata: {json.dumps(payload)}\n\n"
            else:
                yield ": keep-alive\n\n"

    return Response(
        stream_with_context(event_stream()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )


@app.route("/api/stock/<symbol>")
def get_single_stock(symbol):

    symbol = symbol.upper()

    # Find stock
    selected_stock = None

    for name, stock_symbol in STOCKS.items():

        if stock_symbol.upper() == symbol:
            selected_stock = (name, stock_symbol)
            break

    if selected_stock is None:

        return jsonify({
            "error": "Stock not found"
        }), 404

    name, stock_symbol = selected_stock

    if start_market_feed():
        return jsonify(next(
            stock for stock in get_live_snapshot()
            if stock["name"] == name
        ))

    return jsonify(
        get_stock_data(name, stock_symbol)
    )


@app.route("/api/orders", methods=["GET", "POST"])
def order_book():
    if request.method == "GET":
        with order_book_lock:
            stock = request.args.get("stock", "").strip().upper() or None
            return jsonify(get_order_book_snapshot(stock))

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "A JSON order is required."}), 400

    stock = payload.get("stock")
    side = payload.get("side")
    price = payload.get("price")
    quantity = payload.get("quantity")
    if (
        not isinstance(stock, str)
        or not stock.strip()
        or len(stock.strip()) > 30
    ):
        return jsonify({"error": "Enter a valid stock symbol."}), 400
    if side not in ("BUY", "SELL"):
        return jsonify({"error": "Order side must be BUY or SELL."}), 400
    if isinstance(price, bool) or not isinstance(price, (int, float)):
        return jsonify({"error": "Price must be a positive number."}), 400
    try:
        price = float(price)
    except (OverflowError, ValueError):
        return jsonify({"error": "Price must be a positive number."}), 400
    if not math.isfinite(price) or price <= 0:
        return jsonify({"error": "Price must be a positive number."}), 400
    if (
        isinstance(quantity, bool)
        or not isinstance(quantity, int)
        or quantity <= 0
    ):
        return jsonify({
            "error": "Quantity must be a positive whole number."
        }), 400

    result = match_order(stock.strip().upper(), side, price, quantity)
    return jsonify(result), 201




CANDLE_INTERVALS = {
    "1m": "1m",
    "5m": "5m",
    "15m": "15m",
    "1H": "60m",
    "1D": "1d"
}


@app.route("/api/candles")
def get_candles():

    stock_name = request.args.get("stock", "").strip().upper()
    interval = request.args.get("interval", "1m").strip()

    if not stock_name:
        return jsonify({
            "error": "Stock name is required."
        }), 400

    if interval not in CANDLE_INTERVALS:
        return jsonify({
            "error": "Invalid candle interval."
        }), 400

    
    backend_name = next(
        (
            name for name, frontend_symbol in FRONTEND_SYMBOLS.items()
            if frontend_symbol.upper() == stock_name
        ),
        stock_name
    )
    selected_stock = (
        (backend_name, STOCKS[backend_name])
        if backend_name in STOCKS
        else None
    )

    if selected_stock is None:
        return jsonify({
            "error": "Stock not found."
        }), 404

    name, symbol = selected_stock

    try:

        
        if interval == "1m":
            period = "5d"

        elif interval == "5m":
            period = "1mo"

        elif interval == "15m":
            period = "1mo"

        elif interval == "1H":
            period = "3mo"

        else:
            period = "1y"

        ticker = yf.Ticker(symbol)

        data = ticker.history(
            period=period,
            interval=CANDLE_INTERVALS[interval]
        )

        if data.empty:
            return jsonify({
                "error": "No candle data available."
            }), 404

        candles = []

        for timestamp, row in data.iterrows():

            try:
                unix_time = int(timestamp.timestamp())
                values = [
                    float(row[key])
                    for key in ("Open", "High", "Low", "Close")
                ]
                if not all(
                    math.isfinite(value) and value > 0
                    for value in values
                ):
                    continue

                candles.append({
                    "time": unix_time,
                    "open": round(values[0], 2),
                    "high": round(values[1], 2),
                    "low": round(values[2], 2),
                    "close": round(values[3], 2)
                })

            except (KeyError, TypeError, ValueError):
                continue

        if not candles:
            return jsonify({
                "error": "No complete candle data available."
            }), 404

        return jsonify({
            "stock": name,
            "interval": interval,
            "source": "Yahoo Finance",
            "candles": candles
        })

    except Exception as error:

        logger.exception(
            "Candle data error for %s: %s",
            name,
            error
        )

        return jsonify({
            "error": "Unable to load candle data.",
            "message": str(error)
        }), 500


@app.route("/api/live/<stock>")
def get_live_price(stock):

    stock = stock.upper().strip()

    
    stock_name = next(
        (
            name for name, frontend_symbol in FRONTEND_SYMBOLS.items()
            if frontend_symbol.upper() == stock
        ),
        None
    )

    if not stock_name:
        return jsonify({
            "error": "Stock not found."
        }), 404

    
    feed_available = start_market_feed()
    with quote_condition:
        quote = live_quotes.get(stock_name)
        quote = quote.copy() if quote else None

    if quote:
        return jsonify(quote)

    if not feed_available:
        return jsonify(get_stock_data(stock_name, STOCKS[stock_name]))

    return jsonify({
        "name": stock_name,
        "price": 0,
        "change": 0,
        "changePercent": 0,
        "status": "loading",
        "source": "Angel One SmartAPI"
    })


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
