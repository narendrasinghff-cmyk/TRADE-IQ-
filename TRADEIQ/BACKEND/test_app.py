from datetime import datetime, timezone

import app as backend_app
import pytest


@pytest.fixture(autouse=True)
def clear_order_book():
    with backend_app.order_book_lock:
        backend_app.order_book_orders.clear()
        backend_app.order_book_trades.clear()
        backend_app.next_order_id = 1


def test_supported_stocks_have_matching_market_symbols_and_tokens():
    supported_stocks = set(backend_app.STOCKS)

    assert supported_stocks == set(backend_app.ANGELONE_TOKENS)
    assert supported_stocks == set(backend_app.FRONTEND_SYMBOLS)
    assert len(set(backend_app.FRONTEND_SYMBOLS.values())) == len(
        backend_app.FRONTEND_SYMBOLS
    )


def test_root_route_serves_login_html():
    client = backend_app.app.test_client()
    response = client.get("/")

    assert response.status_code == 200
    assert b'id="loginForm"' in response.data
    assert b"Welcome Back" in response.data
    assert b"Stock Trading API is running" not in response.data


def test_news_route_fetches_indian_business_headlines(monkeypatch):
    expected_articles = [{"title": "Market news"}]
    provider_response = {"totalArticles": 1, "articles": expected_articles}
    monkeypatch.setenv("GNEWS_API_KEY", "test-api-key")

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return provider_response

    def fake_get(url, *, params, timeout):
        assert url == "https://gnews.io/api/v4/search"
        assert params == {
            "q": "Indian stock market OR NIFTY OR SENSEX",
            "lang": "en",
            "country": "in",
            "category": "business",
            "max": 10,
            "apikey": "test-api-key"
        }
        assert timeout == 15
        return FakeResponse()

    monkeypatch.setattr(backend_app.requests, "get", fake_get)
    response = backend_app.app.test_client().get("/api/news")

    assert response.status_code == 200
    assert response.json == expected_articles


def test_news_route_uses_google_rss_when_api_key_is_missing(monkeypatch):
    monkeypatch.delenv("GNEWS_API_KEY", raising=False)

    class FakeResponse:
        content = b"""<rss><channel><item>
            <title>Indian markets open higher - Reuters</title>
            <description>Market summary</description>
            <link>https://news.example.com/markets</link>
            <source>Reuters</source>
        </item></channel></rss>"""

        def raise_for_status(self):
            pass

    def fake_get(url, *, timeout):
        assert url.startswith("https://news.google.com/rss/search?")
        assert "hl=en-IN" in url
        assert timeout == 15
        return FakeResponse()

    monkeypatch.setattr(backend_app.requests, "get", fake_get)
    response = backend_app.app.test_client().get("/api/news")

    assert response.status_code == 200
    assert response.json == [{
        "title": "Indian markets open higher - Reuters",
        "description": "Market summary",
        "url": "https://news.example.com/markets",
        "source": {"name": "Reuters"}
    }]


def test_news_route_handles_gnews_failure(monkeypatch):
    monkeypatch.setenv("GNEWS_API_KEY", "test-api-key")

    def fail_request(*args, **kwargs):
        raise backend_app.requests.Timeout("request timed out")

    monkeypatch.setattr(backend_app.requests, "get", fail_request)
    response = backend_app.app.test_client().get("/api/news")

    assert response.status_code == 502
    assert response.json == {
        "error": "Unable to fetch news. Please try again later."
    }


def test_news_category_route_returns_up_to_five_relevant_articles(monkeypatch):
    provider_articles = [
        {"title": f"Banking headline {index}", "description": ""}
        for index in range(6)
    ]
    monkeypatch.setenv("GNEWS_API_KEY", "test-api-key")

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"articles": provider_articles}

    def fake_get(url, *, params, timeout):
        assert url == "https://gnews.io/api/v4/search"
        assert params == {
            "q": "India banking finance banks RBI lenders",
            "lang": "en",
            "country": "in",
            "category": "business",
            "max": 5,
            "apikey": "test-api-key"
        }
        assert timeout == 15
        return FakeResponse()

    monkeypatch.setattr(backend_app.requests, "get", fake_get)
    response = backend_app.app.test_client().get(
        "/api/news?category=banking-finance"
    )

    assert response.status_code == 200
    assert len(response.json) == 5


def test_news_category_route_strips_markup_from_rss_descriptions(monkeypatch):
    monkeypatch.delenv("GNEWS_API_KEY", raising=False)

    class FakeResponse:
        content = b"""<rss><channel>
            <item><title>Banking news</title>
                <description>&lt;a href="https://news.example"&gt;Latest bank news&lt;/a&gt;&lt;br&gt;&lt;script&gt;bad()&lt;/script&gt;</description>
                <link>https://news.example/banking</link>
                <source>Reuters</source>
            </item>
        </channel></rss>"""

        def raise_for_status(self):
            pass

    def fake_get(url, *, params, timeout):
        assert url == "https://news.google.com/rss/search"
        assert params == {
            "q": "India banking finance banks RBI lenders",
            "hl": "en-IN",
            "gl": "IN",
            "ceid": "IN:en"
        }
        assert timeout == 15
        return FakeResponse()

    monkeypatch.setattr(backend_app.requests, "get", fake_get)
    response = backend_app.app.test_client().get(
        "/api/news?category=banking-finance"
    )

    assert response.status_code == 200
    assert response.json[0]["description"] == "Latest bank news"


def test_news_category_route_rejects_unknown_category():
    response = backend_app.app.test_client().get(
        "/api/news?category=unknown"
    )

    assert response.status_code == 400
    assert response.json == {"error": "Choose a valid news category."}


def test_technical_candle_pdf_route_serves_pdf():
    response = backend_app.app.test_client().get("/pdfs/technical-candle")

    assert response.status_code == 200
    assert response.mimetype == "application/pdf"


@pytest.mark.parametrize("filename", [
    "support-%26-resistance-trading.pdf",
    "Stock%20Market%20basics.pdf",
    "technial%20candle.pdf",
    "Risk-Managementpdf.pdf",
    "Trading_Strategy_for_Market.pdf",
    "Stock-Market-Trading-Psychology.pdf"
])
def test_learning_pdf_route_serves_course_pdf(filename):
    response = backend_app.app.test_client().get(f"/pdfs/{filename}")

    assert response.status_code == 200
    assert response.mimetype == "application/pdf"


def test_db_connection_uses_environment_configuration(monkeypatch):
    expected = {
        "host": "db.example.local",
        "user": "tradeiq_user",
        "password": "test-password",
        "database": "tradeiq_test"
    }
    for name, value in {
        "DB_HOST": expected["host"],
        "DB_USER": expected["user"],
        "DB_PASSWORD": expected["password"],
        "DB_NAME": expected["database"]
    }.items():
        monkeypatch.setenv(name, value)

    calls = []
    monkeypatch.setattr(
        backend_app.mysql.connector,
        "connect",
        lambda **kwargs: calls.append(kwargs) or object()
    )

    backend_app.get_db_connection()

    assert calls == [expected]


def test_database_health_checks_connection_and_closes_resources(monkeypatch):
    class FakeCursor:
        closed = False

        def execute(self, query):
            assert query == "SELECT 1"

        def fetchone(self):
            return (1,)

        def close(self):
            self.closed = True

    class FakeConnection:
        closed = False

        def __init__(self):
            self.fake_cursor = FakeCursor()

        def cursor(self):
            return self.fake_cursor

        def close(self):
            self.closed = True

    connection = FakeConnection()
    monkeypatch.setattr(
        backend_app,
        "get_db_connection",
        lambda: connection
    )

    response = backend_app.app.test_client().get("/api/database/health")

    assert response.status_code == 200
    assert response.json == {"connected": True}
    assert connection.fake_cursor.closed
    assert connection.closed


def test_database_health_returns_service_unavailable(monkeypatch):
    def fail_to_connect():
        raise backend_app.mysql.connector.Error("database is offline")

    monkeypatch.setattr(backend_app, "get_db_connection", fail_to_connect)

    response = backend_app.app.test_client().get("/api/database/health")

    assert response.status_code == 503
    assert response.json == {
        "connected": False,
        "error": "Unable to connect to the configured database."
    }


def test_order_book_matches_eligible_quantity_without_accounting_fields():
    client = backend_app.app.test_client()

    sell_response = client.post("/api/orders", json={
        "stock": "RELIANCE",
        "side": "SELL",
        "price": 100,
        "quantity": 10
    })
    buy_response = client.post("/api/orders", json={
        "stock": "RELIANCE",
        "side": "BUY",
        "price": 105,
        "quantity": 6
    })

    assert sell_response.status_code == 201
    assert buy_response.status_code == 201
    assert buy_response.json["remaining"] == 0
    assert buy_response.json["fills"][0]["price"] == 100
    assert buy_response.json["fills"][0]["quantity"] == 6
    assert buy_response.json["sellOrders"][0]["remaining"] == 4
    assert "balance" not in buy_response.json


def test_order_book_rejects_non_crossing_and_invalid_quantity():
    client = backend_app.app.test_client()

    client.post("/api/orders", json={
        "stock": "TCS",
        "side": "SELL",
        "price": 100,
        "quantity": 3
    })
    response = client.post("/api/orders", json={
        "stock": "TCS",
        "side": "BUY",
        "price": 99,
        "quantity": 2
    })
    invalid_response = client.post("/api/orders", json={
        "stock": "TCS",
        "side": "BUY",
        "price": 101,
        "quantity": 1.5
    })

    assert response.status_code == 201
    assert response.json["fills"] == []
    assert response.json["remaining"] == 2
    assert len(response.json["buyOrders"]) == 1
    assert len(response.json["sellOrders"]) == 1
    assert invalid_response.status_code == 400


def test_market_route_returns_frontend_symbol_shape(monkeypatch):
    monkeypatch.setattr(backend_app, "start_market_feed", lambda: False)
    monkeypatch.setattr(
        backend_app,
        "get_stock_data",
        lambda name, symbol: {
            "name": name,
            "price": 100,
            "changePercent": 1.5,
            "status": "success"
        }
    )

    response = backend_app.app.test_client().get("/api/market")

    assert response.status_code == 200
    symbols = {stock["symbol"] for stock in response.json}
    assert "HDFCBANK" in symbols
    assert "ICICIBANK" in symbols
    assert {
        "HINDUNILVR",
        "WIPRO",
        "ITC",
        "AXISBANK",
        "KOTAKBANK",
        "LT"
    }.issubset(symbols)
    assert response.json[0]["change"] == 1.5


@pytest.mark.parametrize(
    ("frontend_symbol", "ticker_symbol", "stock_name"),
    [
        ("HDFCBANK", "HDFCBANK.NS", "HDFC BANK"),
        ("HINDUNILVR", "HINDUNILVR.NS", "HINDUSTAN UNILEVER")
    ]
)
def test_candle_api_accepts_frontend_symbols(
    monkeypatch,
    frontend_symbol,
    ticker_symbol,
    stock_name
):
    class FakeHistory:
        empty = False

        def iterrows(self):
            yield datetime.fromtimestamp(1710000000, timezone.utc), {
                "Open": 100.0,
                "High": 105.0,
                "Low": 98.0,
                "Close": 103.0
            }

    class FakeTicker:
        def history(self, **kwargs):
            assert kwargs == {
                "period": "5d",
                "interval": "1m",
            }
            return FakeHistory()

    ticker_symbols = []
    monkeypatch.setattr(
        backend_app.yf,
        "Ticker",
        lambda symbol: ticker_symbols.append(symbol) or FakeTicker()
    )
    response = backend_app.app.test_client().get(
        f"/api/candles?stock={frontend_symbol}&interval=1m"
    )

    assert response.status_code == 200
    assert ticker_symbols == [ticker_symbol]
    assert response.json["stock"] == stock_name
    assert response.json["candles"] == [{
        "time": 1710000000,
        "open": 100.0,
        "high": 105.0,
        "low": 98.0,
        "close": 103.0
    }]


@pytest.mark.parametrize(
    ("frontend_symbol", "stock_name", "ticker_symbol"),
    [
        ("HDFCBANK", "HDFC BANK", "HDFCBANK.NS"),
        ("LT", "LARSEN & TOUBRO", "LT.NS")
    ]
)
def test_live_price_api_supports_frontend_symbols(
    monkeypatch,
    frontend_symbol,
    stock_name,
    ticker_symbol
):
    monkeypatch.setattr(backend_app, "start_market_feed", lambda: False)

    def fake_get_stock_data(name, symbol):
        assert name == stock_name
        assert symbol == ticker_symbol
        return {
            "name": name,
            "symbol": symbol,
            "price": 123.45,
            "change": 1.25,
            "changePercent": 1.02,
            "status": "success",
            "source": "Yahoo Finance (delayed)"
        }

    monkeypatch.setattr(
        backend_app,
        "get_stock_data",
        fake_get_stock_data
    )
    backend_app.live_quotes.clear()

    response = backend_app.app.test_client().get(
        f"/api/live/{frontend_symbol}"
    )

    assert response.status_code == 200
    assert response.json["name"] == stock_name
    assert response.json["price"] == 123.45
    assert response.json["source"] == "Yahoo Finance (delayed)"
