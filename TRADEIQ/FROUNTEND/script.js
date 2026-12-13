const API_URL = "http://127.0.0.1:5000";
const CANDLE_API_URL = `${API_URL}/api/candles`;
const ORDER_BOOK_URL = `${API_URL}/api/orders`;
const PAPER_HOLDINGS_KEY = "tradeiq_paper_holdings";
const PAPER_TRADES_KEY = "tradeiq_paper_trades";
const INITIAL_PAPER_BALANCE = 100000;
let paperPositionPriceLines = [];
let paperPositionOverlayKey = "";



let marketData = [];
let marketPriceStream = null;
let liveMarketFeedActive = false;
let positionPriceRefreshInFlight = false;


/* =====================================================
   FORMAT MONEY
===================================================== */

function formatMoney(value) {

    return new Intl.NumberFormat(
        "en-IN",
        {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }
    ).format(value);

}


function formatSignedMoney(value) {
    const amount = formatMoney(Math.abs(value));
    return value < 0 ? `-${amount}` : `+${amount}`;
}


function getIndiaMarketSession(date = new Date()) {
    const timeZone = "Asia/Kolkata";
    const weekday = new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "short"
    }).format(date);
    const timeParts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);
    const parts = Object.fromEntries(
        timeParts.map(part => [part.type, part.value])
    );
    const minutes = Number(parts.hour) * 60 + Number(parts.minute);
    const isWeekday = !["Sat", "Sun"].includes(weekday);

    return {
        isOpen: isWeekday && minutes >= 9 * 60 + 15 && minutes < 15 * 60 + 15,
        weekday,
        time: `${parts.hour}:${parts.minute}`
    };
}


function updateMarketSessionUI() {
    const session = getIndiaMarketSession();
    document.querySelectorAll("[data-market-session]").forEach(label => {
        label.textContent = session.isOpen ? "MARKET OPEN" : "MARKET CLOSED";
        label.closest(".market-open, .terminal-market-status")
            ?.classList.toggle("market-session-closed", !session.isOpen);
    });
}



const loginForm =
    document.getElementById("loginForm");


if (loginForm) {

    loginForm.addEventListener(
        "submit",
        function (event) {

            event.preventDefault();


            const username =
                document.getElementById(
                    "username"
                ).value.trim();


            const password =
                document.getElementById(
                    "password"
                ).value.trim();


            const error =
                document.getElementById(
                    "loginError"
                );


            if (!username || !password) {

                error.innerText =
                    "Please enter username and password.";

                return;

            }


            localStorage.setItem(
                "username",
                username
            );


            window.location.href = "dashboard.HTML";

        }
    );

}


const showPassword =
    document.getElementById(
        "showPassword"
    );


if (showPassword) {

    showPassword.addEventListener(
        "click",
        function () {

            const password =
                document.getElementById(
                    "password"
                );


            if (
                password.type ===
                "password"
            ) {

                password.type =
                    "text";

                showPassword.innerText =
                    "🙈";

            } else {

                password.type =
                    "password";

                showPassword.innerText =
                    "👁";

            }

        }
    );

}


/* =====================================================
   DEMO ACCOUNT
===================================================== */

const demoBtn =
    document.getElementById(
        "demoBtn"
    );


if (demoBtn) {

    demoBtn.addEventListener(
        "click",
        function () {

            document.getElementById(
                "username"
            ).value = "DemoUser";


            document.getElementById(
                "password"
            ).value = "demo123";


            loginForm.dispatchEvent(
                new Event("submit")
            );

        }
    );

}


/* =====================================================
   GET MARKET DATA
===================================================== */

async function getMarketData() {

    try {

        const response =
            await fetch(
                API_URL +
                "/api/market"
            );


        if (!response.ok) {

            throw new Error(
                "Market API error"
            );

        }


        marketData =
            await response.json();


        updateMarketUI();


    } catch (error) {

        console.log(
            "Backend not connected:",
            error
        );


        /*
           Demo fallback data.
           This keeps the frontend working
           even if Flask is not running.
        */

        marketData = [

            {
                symbol: "NIFTY 50",
                price: 24832.20,
                change: 0.82
            },

            {
                symbol: "SENSEX",
                price: 81445.67,
                change: 0.65
            },

            {
                symbol: "BANK NIFTY",
                price: 55241.30,
                change: -0.24
            },

            {
                symbol: "RELIANCE",
                price: 1450.50,
                change: 0.55
            },

            {
                symbol: "TCS",
                price: 3210.40,
                change: -0.32
            },

            {
                symbol: "INFY",
                price: 1530.25,
                change: 1.10
            },

            {
                symbol: "HDFCBANK",
                price: 1940.20,
                change: -0.15
            },

            {
                symbol: "ICICIBANK",
                price: 1410.80,
                change: 0.72
            },

            {
                symbol: "SBIN",
                price: 820.50,
                change: 0.34
            }

        ];


        updateMarketUI();

    }

}


/* =====================================================
   UPDATE MARKET UI
===================================================== */

function updateMarketUI() {

    const find =
        symbol =>
            marketData.find(
                item =>
                    item.symbol === symbol
            );


    /* NIFTY */

    const nifty =
        find("NIFTY 50");


    if (nifty) {

        setText(
            "niftyPrice",
            formatNumber(
                nifty.price
            )
        );

        setChange(
            "niftyChange",
            nifty.change
        );

        setText(
            "loginNifty",
            formatNumber(
                nifty.price
            )
        );

    }


    /* SENSEX */

    const sensex =
        find("SENSEX");


    if (sensex) {

        setText(
            "sensexPrice",
            formatNumber(
                sensex.price
            )
        );

        setChange(
            "sensexChange",
            sensex.change
        );

        setText(
            "loginSensex",
            formatNumber(
                sensex.price
            )
        );

    }


    /* BANK NIFTY */

    const bank =
        find("BANK NIFTY");


    if (bank) {

        setText(
            "bankPrice",
            formatNumber(
                bank.price
            )
        );

        setChange(
            "bankChange",
            bank.change
        );

    }


    updateStockSelectors();
    updateStockTable();

    updateDashboardStocks();
    updatePaperPortfolio();
    updatePaperTradePrice();
    updateTradingPriceUI();
    updatePaperTerminalFromMarket();
    processPaperRiskExits();

}


function updateStockSelectors() {
    const stocks = marketData.filter(
        item => !["NIFTY 50", "SENSEX", "BANK NIFTY"].includes(item.symbol)
    );

    ["tradeStock", "paperStock"].forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;

        const selectedSymbol = select.value;
        const options = stocks.map(stock => {
            const option = document.createElement("option");
            option.value = stock.symbol;
            option.textContent =
                stockNames[stock.symbol] || stock.name || stock.symbol;
            return option;
        });

        select.replaceChildren(...options);
        if (stocks.some(stock => stock.symbol === selectedSymbol)) {
            select.value = selectedSymbol;
        }
    });
}


/* =====================================================
   FORMAT NUMBER
===================================================== */

function formatNumber(value) {

    return new Intl.NumberFormat(
        "en-IN",
        {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }
    ).format(value);

}


/* =====================================================
   SET TEXT
===================================================== */

function setText(id, value) {

    const element =
        document.getElementById(id);


    if (element) {

        element.innerText =
            value;

    }

}


/* =====================================================
   SET UP/DOWN
===================================================== */

function setChange(id, change) {

    const element =
        document.getElementById(id);


    if (!element) return;


    if (change >= 0) {

        element.innerText =
            `▲ +${change.toFixed(2)}%`;

        element.style.color =
            "#00ff88";

    } else {

        element.innerText =
            `▼ ${change.toFixed(2)}%`;

        element.style.color =
            "#ff4538";

    }

}


/* =====================================================
   STOCK TABLE
===================================================== */

function updateStockTable() {

    const table =
        document.getElementById(
            "stockTable"
        );


    if (!table) return;


    const stocks =
        marketData.filter(
            item =>
                ![
                    "NIFTY 50",
                    "SENSEX",
                    "BANK NIFTY"
                ].includes(
                    item.symbol
                )
        );


    table.innerHTML = "";


    stocks.forEach(
        stock => {

            const row =
                document.createElement(
                    "tr"
                );


            const changeClass =
                stock.change >= 0
                    ? "positive"
                    : "negative";


            const arrow =
                stock.change >= 0
                    ? "▲"
                    : "▼";


            row.innerHTML = `

                <td>
                    <strong>
                        ${stock.symbol}
                    </strong>
                </td>

                <td>
                    ₹${formatNumber(stock.price)}
                </td>

                <td class="${changeClass}">

                    ${arrow}
                    ${Math.abs(stock.change).toFixed(2)}%

                </td>

                <td>

                    <span class="${changeClass}">
                        ${stock.change >= 0
                            ? "UP"
                            : "DOWN"}
                    </span>

                </td>

                <td>

                    <button
                        class="trade-stock-button"
                        onclick="tradeStock('${stock.symbol}')"
                    >

                        TRADE

                    </button>

                </td>

            `;


            table.appendChild(row);

        }
    );

}


/* =====================================================
   DASHBOARD STOCKS
===================================================== */

function updateDashboardStocks() {

    const container =
        document.getElementById(
            "dashboardStocks"
        );


    if (!container) return;


    const stocks =
        marketData.slice(3, 8);


    container.innerHTML = "";


    stocks.forEach(
        stock => {

            const div =
                document.createElement(
                    "div"
                );


            div.innerHTML = `

                <strong>
                    ${stock.symbol}
                </strong>

                <span>
                    ₹${formatNumber(stock.price)}
                </span>

                <b style="
                    color:${stock.change >= 0
                        ? '#00ff88'
                        : '#ff4538'}
                ">

                    ${stock.change >= 0
                        ? '▲'
                        : '▼'}

                    ${Math.abs(stock.change).toFixed(2)}%

                </b>

            `;


            container.appendChild(div);

        }
    );

}


/* =====================================================
   STOCK SEARCH
===================================================== */

const stockSearch =
    document.getElementById(
        "stockSearch"
    );


if (stockSearch) {

    stockSearch.addEventListener(
        "input",
        function () {

            const search =
                this.value
                    .toLowerCase()
                    .trim();


            const rows =
                document.querySelectorAll(
                    "#stockTable tr"
                );


            rows.forEach(
                row => {

                    row.style.display =
                        row.innerText
                            .toLowerCase()
                            .includes(search)
                            ? ""
                            : "none";

                }
            );

        }
    );

}


/* =====================================================
   TRADE STOCK
===================================================== */

function tradeStock(symbol) {

    localStorage.setItem(
        "selectedStock",
        symbol
    );


    window.location.href =
        "trading.HTML";

}


/* =====================================================
   TRADING
===================================================== */

let selectedOrderType = "BUY";


function selectOrderType(type) {

    if (type !== "BUY" && type !== "SELL") return;

    selectedOrderType = type;


    const buy =
        document.getElementById(
            "buyButton"
        );


    const sell =
        document.getElementById(
            "sellButton"
        );


    if (buy && sell) {
        buy.classList.toggle("active", type === "BUY");
        sell.classList.toggle("active", type === "SELL");
    }

    const paperBuy = document.getElementById("paperBuyButton");
    const paperSell = document.getElementById("paperSellButton");
    if (paperBuy && paperSell) {
        paperBuy.classList.toggle("active", type === "BUY");
        paperSell.classList.toggle("active", type === "SELL");
    }

}


/* =====================================================
   LOAD SELECTED STOCK
===================================================== */

const tradeStockSelect =
    document.getElementById(
        "tradeStock"
    );


if (tradeStockSelect) {

    const selected =
        localStorage.getItem(
            "selectedStock"
        );


    if (selected) {

        for (
            const option
            of tradeStockSelect.options
        ) {

            if (
                option.value
                    .toUpperCase()
                    ===
                selected
                    .toUpperCase()
            ) {

                option.selected =
                    true;

                break;

            }

        }

    }

    tradeStockSelect.addEventListener("change", loadOrderBook);

}


/* =====================================================
   ORDER TOTAL
===================================================== */

const tradePrice =
    document.getElementById(
        "tradePrice"
    );

const tradeQuantity =
    document.getElementById(
        "tradeQuantity"
    );


function updateOrderTotal() {

    if (!tradePrice || !tradeQuantity)
        return;


    const price =
        Number(
            tradePrice.value
        ) || 0;


    const quantity =
        Number(
            tradeQuantity.value
        ) || 0;


    const total =
        price * quantity;


    setText(
        "orderTotal",
        formatMoney(total)
    );

}


if (tradePrice) {

    tradePrice.addEventListener(
        "input",
        updateOrderTotal
    );

}


if (tradeQuantity) {

    tradeQuantity.addEventListener(
        "input",
        updateOrderTotal
    );

}


/* =====================================================
   ORDER MATCHING
===================================================== */

function renderOrderBook(book) {
    const renderSide = (orders) => orders.length
        ? orders.map(order => `
            <div>
                <strong>${escapeHtml(order.stock)}</strong><br>
                ₹${formatNumber(order.price)} × ${order.remaining}
            </div>
        `).join("")
        : "<div>No open orders</div>";

    setHTML("sellOrders", renderSide(book.sellOrders || []));
    setHTML("buyOrders", renderSide(book.buyOrders || []));
}


async function loadOrderBook() {
    if (!document.getElementById("buyOrders")) return;

    try {
        const stock = document.getElementById("tradeStock")?.value || "";
        const response = await fetch(
            `${ORDER_BOOK_URL}?stock=${encodeURIComponent(stock)}`
        );
        const book = await response.json();
        if (!response.ok) throw new Error(book.error || "Unable to load the order book.");
        renderOrderBook(book);
    }
    catch (error) {
        setText("matchingResult", `Order book unavailable: ${error.message}`);
    }
}


async function placeOrder() {
    const stock = document.getElementById("tradeStock")?.value;
    const price = Number(document.getElementById("tradePrice")?.value);
    const quantity = Number(document.getElementById("tradeQuantity")?.value);
    const message = document.getElementById("tradeMessage");

    if (!stock || !Number.isFinite(price) || price <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
        if (message) {
            message.innerText = "Enter a valid limit price and whole-share quantity.";
            message.style.color = "#ff4538";
        }
        return;
    }

    try {
        const response = await fetch(ORDER_BOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stock, side: selectedOrderType, price, quantity })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Order could not be submitted.");

        renderOrderBook(result);
        const filled = (result.fills || []).reduce((total, fill) => total + fill.quantity, 0);
        const execution = filled
            ? `${selectedOrderType} ${filled} ${stock} share(s) matched: ${result.fills.map(fill => `${fill.quantity} @ ${formatMoney(fill.price)}`).join(", ")}.`
            : `${selectedOrderType} order added to the book; no opposite order matched.`;
        setText("matchingResult", `${execution}${result.remaining ? ` ${result.remaining} share(s) remain open.` : ""}`);
        if (message) {
            message.innerText = "Order matching does not change your paper cash or holdings.";
            message.style.color = "#00ff88";
        }
    }
    catch (error) {
        if (message) {
            message.innerText = error.message;
            message.style.color = "#ff4538";
        }
    }
}


function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


function setHTML(id, value) {
    const element = document.getElementById(id);
    if (element) element.innerHTML = value;
}


/* =====================================================
   PAPER ACCOUNT
===================================================== */

function getPaperBalance() {
    const saved = localStorage.getItem("balance");
    if (saved === null) return INITIAL_PAPER_BALANCE;
    const balance = Number(saved);
    return Number.isFinite(balance) && balance >= 0 ? balance : INITIAL_PAPER_BALANCE;
}


function getPaperHoldings() {
    try {
        const holdings = JSON.parse(localStorage.getItem(PAPER_HOLDINGS_KEY));
        if (!holdings || typeof holdings !== "object" || Array.isArray(holdings)) {
            return {};
        }

        let migrated = false;
        Object.entries(holdings).forEach(([stock, position]) => {
            if (Number(position.quantity) <= 0 || Array.isArray(position.lots)) return;
            position.lots = [{
                id: `legacy-${stock}`,
                quantity: Number(position.quantity),
                entryPrice: Number(position.averagePrice),
                stopLoss: position.stopLoss ?? null,
                takeProfit: position.takeProfit ?? null,
                openedAt: Date.now()
            }];
            delete position.stopLoss;
            delete position.takeProfit;
            migrated = true;
        });
        if (migrated) {
            localStorage.setItem(PAPER_HOLDINGS_KEY, JSON.stringify(holdings));
        }
        return holdings;
    }
    catch (error) {
        return {};
    }
}


function resetPaperRiskInputs() {
    const stopLoss = document.getElementById("paperStopLoss");
    const takeProfit = document.getElementById("paperTakeProfit");
    if (stopLoss) stopLoss.value = "";
    if (takeProfit) takeProfit.value = "";
}


function updatePaperPositionTotals(position) {
    const lots = (position.lots || []).filter(lot => Number(lot.quantity) > 0);
    position.lots = lots;
    position.quantity = lots.reduce((total, lot) => total + Number(lot.quantity), 0);
    const cost = lots.reduce(
        (total, lot) => total + Number(lot.quantity) * Number(lot.entryPrice),
        0
    );
    position.averagePrice = position.quantity > 0 ? cost / position.quantity : 0;
    position.shortLots = (position.shortLots || [])
        .filter(lot => Number(lot.quantity) > 0);
    position.shortQuantity = position.shortLots.reduce(
        (total, lot) => total + Number(lot.quantity),
        0
    );
    const shortValue = position.shortLots.reduce(
        (total, lot) => total + Number(lot.quantity) * Number(lot.entryPrice),
        0
    );
    position.shortAveragePrice = position.shortQuantity > 0
        ? shortValue / position.shortQuantity
        : 0;
}


function getSelectedOpenPaperTrade() {
    const selector = document.getElementById("openPaperTrade");
    if (!selector?.value) return null;
    try {
        const selection = JSON.parse(selector.value);
        const position = getPaperHoldings()[selection.stock];
        const lot = position?.lots?.find(item => item.id === selection.id);
        return lot ? { stock: selection.stock, lot } : null;
    }
    catch (error) {
        return null;
    }
}


function refreshOpenPaperTrades() {
    const selector = document.getElementById("openPaperTrade");
    if (!selector) return;

    const previousValue = selector.value;
    const openTrades = Object.entries(getPaperHoldings()).flatMap(([stock, position]) =>
        (position.lots || [])
            .filter(lot => Number(lot.quantity) > 0)
            .map(lot => ({ stock, lot }))
    ).sort((left, right) => Number(left.lot.openedAt) - Number(right.lot.openedAt));

    selector.replaceChildren(new Option("Select an open trade", ""));
    openTrades.forEach(({ stock, lot }, index) => {
        const price = getCurrentTradingPrice(stock);
        const profitLoss = price > 0
            ? (price - Number(lot.entryPrice)) * Number(lot.quantity)
            : 0;
        const leverage = Number(lot.leverage) || 1;
        const option = new Option(
            `${stock} · #${index + 1} · ${lot.quantity} @ ${formatMoney(lot.entryPrice)} · ${leverage}x · P/L ${price > 0 ? formatSignedMoney(profitLoss) : "--"}`,
            JSON.stringify({ stock, id: lot.id })
        );
        selector.add(option);
    });
    if (openTrades.some(({ stock, lot }) =>
        JSON.stringify({ stock, id: lot.id }) === previousValue
    )) {
        selector.value = previousValue;
    }

    const stopButton = document.getElementById("stopPaperTradeButton");
    const selected = getSelectedOpenPaperTrade();
    if (stopButton) {
        stopButton.disabled = !selected || getCurrentTradingPrice(selected.stock) <= 0;
    }
    [
        "selectedTradeStopLoss",
        "selectedTradeTakeProfit",
        "selectedTradeStopLossButton",
        "selectedTradeTakeProfitButton"
    ].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.disabled = !selected;
    });
}


function syncSelectedTradeRiskInputs() {
    const selected = getSelectedOpenPaperTrade();
    const stopLoss = document.getElementById("selectedTradeStopLoss");
    const takeProfit = document.getElementById("selectedTradeTakeProfit");
    if (stopLoss) {
        stopLoss.value = selected?.lot.stopLoss == null
            ? ""
            : Number(selected.lot.stopLoss).toFixed(2);
    }
    if (takeProfit) {
        takeProfit.value = selected?.lot.takeProfit == null
            ? ""
            : Number(selected.lot.takeProfit).toFixed(2);
    }
}


function handleOpenPaperTradeSelection() {
    refreshOpenPaperTrades();
    syncSelectedTradeRiskInputs();
    updatePaperPositionDisplay();
}


function setSelectedTradeRisk(riskType) {
    const riskFields = {
        stopLoss: {
            inputId: "selectedTradeStopLoss",
            label: "Stop loss"
        },
        takeProfit: {
            inputId: "selectedTradeTakeProfit",
            label: "Take profit"
        }
    };
    const field = riskFields[riskType];
    const selected = getSelectedOpenPaperTrade();
    const message = document.getElementById("positionMessage");
    if (!field || !selected) {
        if (message) message.innerText = "Select an open trade first.";
        return;
    }

    const inputValue = document.getElementById(field.inputId)?.value.trim() || "";
    const value = inputValue ? Number(inputValue) : null;
    const entryPrice = Number(selected.lot.entryPrice);
    if (inputValue && (!Number.isFinite(value) || value <= 0)) {
        if (message) message.innerText = `${field.label} must be a positive price.`;
        return;
    }
    if (
        value !== null
        && riskType === "stopLoss"
        && value >= entryPrice
    ) {
        if (message) message.innerText = "Stop loss must be below this trade's entry price.";
        return;
    }
    if (
        value !== null
        && riskType === "takeProfit"
        && value <= entryPrice
    ) {
        if (message) message.innerText = "Take profit must be above this trade's entry price.";
        return;
    }

    const holdings = getPaperHoldings();
    const position = holdings[selected.stock];
    const lot = position?.lots?.find(item => item.id === selected.lot.id);
    if (!lot) {
        if (message) message.innerText = "That trade is no longer open.";
        refreshOpenPaperTrades();
        syncSelectedTradeRiskInputs();
        return;
    }

    lot[riskType] = value;
    localStorage.setItem(PAPER_HOLDINGS_KEY, JSON.stringify(holdings));
    updatePaperPositionDisplay();
    if (message) {
        message.innerText = value === null
            ? `${field.label} cleared for the selected trade.`
            : `${field.label} set to ${formatMoney(value)} for the selected trade.`;
        message.style.color = "#00ff88";
    }
}


function updatePaperTradePrice() {
    const select = document.getElementById("paperStock");
    const input = document.getElementById("paperPrice");
    if (!select || !input || input.dataset.userEdited === "true") return;

    const quote = marketData.find(item => item.symbol === select.value);
    if (quote && Number(quote.price) > 0) input.value = Number(quote.price).toFixed(2);
    updatePaperOrderTotal();
}


function updatePaperPortfolio() {
    const table = document.getElementById("portfolioTable");
    if (!table) return;

    const holdings = getPaperHoldings();
    let invested = 0;
    let unrealizedProfit = 0;
    const positions = Object.entries(holdings).filter(([, position]) =>
        Number(position.quantity) > 0 || Number(position.shortQuantity) > 0
    );
    renderPaperShareSummary(positions);

    table.innerHTML = positions.length ? positions.map(([symbol, position]) => {
        const longQuantity = Number(position.quantity) || 0;
        const shortQuantity = Number(position.shortQuantity) || 0;
        const quantity = longQuantity || shortQuantity;
        const averagePrice = longQuantity
            ? Number(position.averagePrice)
            : Number(position.shortAveragePrice);
        const quote = marketData.find(item => item.symbol === symbol);
        const currentPrice = quote ? Number(quote.price) : averagePrice;
        const longCost = longQuantity * Number(position.averagePrice || 0);
        const shortMargin = (position.shortLots || []).reduce(
            (total, lot) => total + (
                Number(lot.quantity) * Number(lot.entryPrice)
                / (Number(lot.leverage) || 1)
            ),
            0
        );
        const longProfit = (position.lots || []).reduce(
            (total, lot) => total + (
                (currentPrice - Number(lot.entryPrice)) * Number(lot.quantity)
            ),
            0
        );
        const shortProfit = (position.shortLots || []).reduce(
            (total, lot) => total + (
                (Number(lot.entryPrice) - currentPrice) * Number(lot.quantity)
            ),
            0
        );
        const cost = longCost + shortMargin;
        const sideLabel = longQuantity ? `LONG ${longQuantity}` : `SHORT ${shortQuantity}`;
        invested += cost;
        unrealizedProfit += longProfit + shortProfit;
        return `<tr>
            <td>${escapeHtml(symbol)}</td>
            <td>${sideLabel}</td>
            <td>${formatMoney(averagePrice)}</td>
            <td>${formatMoney(currentPrice)}</td>
            <td>${formatMoney(cost)}</td>
            <td class="${longProfit + shortProfit >= 0 ? "positive" : "negative"}">${formatSignedMoney(longProfit + shortProfit)}</td>
        </tr>`;
    }).join("") : `<tr><td colspan="6">No holdings yet. Place a paper BUY or SELL order to get started.</td></tr>`;

    const realizedProfit = getPaperTrades().reduce(
        (total, trade) => total + Number(trade.realizedPnl || 0),
        0
    );
    const profit = unrealizedProfit + realizedProfit;
    setText("investedAmount", formatMoney(invested));
    setText("portfolioProfit", formatSignedMoney(profit));
    setText("portfolioBalance", formatMoney(getPaperBalance()));
    const profitElement = document.getElementById("portfolioProfit");
    if (profitElement) profitElement.style.color = profit >= 0 ? "#00ff88" : "#ff4538";
    renderPaperTradeHistory();
    updatePaperPositionDisplay();
}


function renderPaperShareSummary(positions) {
    const summary = document.getElementById("paperShareSummary");
    if (!summary) return;
    if (!positions.length) {
        summary.innerHTML = "<p>No open share positions yet. Place a paper BUY or SELL order to get started.</p>";
        return;
    }

    summary.innerHTML = positions.map(([symbol, position]) => {
        const longQuantity = Number(position.quantity) || 0;
        const shortQuantity = Number(position.shortQuantity) || 0;
        const quote = marketData.find(item => item.symbol === symbol);
        const currentPrice = Number(quote?.price) || Number(position.averagePrice)
            || Number(position.shortAveragePrice) || 0;
        const longPnl = (position.lots || []).reduce(
            (total, lot) => total + (
                (currentPrice - Number(lot.entryPrice)) * Number(lot.quantity)
            ),
            0
        );
        const shortPnl = (position.shortLots || []).reduce(
            (total, lot) => total + (
                (Number(lot.entryPrice) - currentPrice) * Number(lot.quantity)
            ),
            0
        );
        const pnl = longPnl + shortPnl;
        const positionLabel = [
            longQuantity > 0 ? `LONG ${longQuantity}` : "",
            shortQuantity > 0 ? `SHORT ${shortQuantity}` : ""
        ].filter(Boolean).join(" · ");
        return `<div class="paper-share-summary-item">
            <strong>${escapeHtml(symbol)}</strong>
            <span>${positionLabel}</span>
            <span class="${pnl >= 0 ? "positive" : "negative"}">${formatSignedMoney(pnl)}</span>
        </div>`;
    }).join("");
}


function showPaperView(view) {
    const availableViews = ["trade", "portfolio", "history"];
    if (!availableViews.includes(view)) return;

    document.querySelectorAll("[data-paper-view]").forEach(section => {
        section.hidden = section.dataset.paperView !== view;
    });
    document.querySelectorAll("[data-paper-nav]").forEach(button => {
        const isActive = button.dataset.paperNav === view;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });

    if (view === "trade") {
        window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    }
}


function getPaperTrades() {
    try {
        const trades = JSON.parse(localStorage.getItem(PAPER_TRADES_KEY));
        return Array.isArray(trades) ? trades : [];
    }
    catch (error) {
        return [];
    }
}


function getPaperTradeProfitLoss(trade, trades) {
    if (trade.side === "SELL" && !trade.shortPositionId) {
        return Number(trade.realizedPnl || 0);
    }
    if (trade.shortAllocations) {
        return Number(trade.realizedPnl || 0);
    }
    if (trade.side === "SELL" && trade.shortPositionId) {
        const shortLot = Object.values(getPaperHoldings())
            .flatMap(position => position.shortLots || [])
            .find(lot => lot.id === trade.shortPositionId);
        if (!shortLot) return Number(trade.realizedPnl || 0);
        const quote = marketData.find(item => item.symbol === trade.stock);
        if (!quote || Number(quote.price) <= 0) {
            return Number(trade.realizedPnl || 0) || null;
        }
        return Number(trade.realizedPnl || 0) + (
            (Number(shortLot.entryPrice) - Number(quote.price))
            * Number(shortLot.quantity)
        );
    }
    if (trade.side !== "BUY" || !trade.positionId) return null;

    const realizedProfit = trades
        .filter(exit => exit.side === "SELL")
        .flatMap(exit => {
            if (Array.isArray(exit.allocations)) return exit.allocations;
            return exit.positionId === trade.positionId
                ? [{ positionId: exit.positionId, realizedPnl: exit.realizedPnl }]
                : [];
        })
        .filter(allocation => allocation.positionId === trade.positionId)
        .reduce((total, allocation) => total + Number(allocation.realizedPnl || 0), 0);

    const openLot = Object.values(getPaperHoldings())
        .flatMap(position => position.lots || [])
        .find(lot => lot.id === trade.positionId);
    if (!openLot) return realizedProfit;

    const quote = marketData.find(item => item.symbol === trade.stock);
    if (!quote || Number(quote.price) <= 0) {
        return realizedProfit === 0 ? null : realizedProfit;
    }
    const unrealizedProfit = (
        Number(quote.price) - Number(openLot.entryPrice)
    ) * Number(openLot.quantity);
    return realizedProfit + unrealizedProfit;
}


function renderPaperTradeHistory() {
    const table = document.getElementById("tradeHistoryTable");
    if (!table) return;

    const allTrades = getPaperTrades();
    const trades = allTrades.slice().reverse();
    table.innerHTML = trades.length ? trades.map(trade => {
        const profitLoss = getPaperTradeProfitLoss(trade, allTrades);
        const profitLossClass = profitLoss === null
            ? ""
            : profitLoss >= 0 ? "positive" : "negative";
        return `<tr>
            <td>${new Date(trade.time).toLocaleString("en-IN")}</td>
            <td>${escapeHtml(trade.stock)}</td>
            <td class="${trade.side === "BUY" ? "positive" : "negative"}">${trade.side}${trade.exitReason ? ` · ${escapeHtml(trade.exitReason)}` : ""}</td>
            <td>${formatMoney(trade.price)}</td>
            <td>${trade.quantity}</td>
            <td>${formatMoney(trade.value)}</td>
            <td class="${profitLossClass}">${profitLoss === null ? "--" : formatSignedMoney(profitLoss)}</td>
        </tr>`;
    }).join("") : `<tr><td colspan="7">No trades yet.</td></tr>`;
}


function placePaperOrder() {
    const stock = document.getElementById("paperStock")?.value;
    const orderType = document.getElementById("paperOrderType")?.value || "MARKET";
    const marketPrice = getCurrentTradingPrice(stock);
    const limitPrice = Number(document.getElementById("paperPrice")?.value);
    let price = orderType === "MARKET" ? marketPrice : limitPrice;
    const baseQuantity = Number(document.getElementById("paperQuantity")?.value);
    const leverage = Number(document.getElementById("paperLeverage")?.value) || 1;
    const quantity = selectedOrderType === "BUY"
        ? baseQuantity * leverage
        : baseQuantity;
    const message = document.getElementById("paperTradeMessage");

    const showMessage = (text, success = false) => {
        if (!message) return;
        message.innerText = text;
        message.style.color = success ? "#00ff88" : "#ff4538";
    };

    if (
        !stock
        || !Number.isFinite(price)
        || price <= 0
        || !Number.isInteger(baseQuantity)
        || baseQuantity <= 0
        || !Number.isInteger(quantity)
        || quantity <= 0
    ) {
        showMessage(orderType === "MARKET"
            ? "A valid market quote and whole-share quantity are required."
            : "Enter a valid limit price and whole-share quantity.");
        return;
    }

    if (orderType === "LIMIT") {
        if (!Number.isFinite(marketPrice) || marketPrice <= 0) {
            showMessage("A current market quote is required to check this limit order.");
            return;
        }
        if (selectedOrderType === "BUY" && marketPrice > limitPrice) {
            showMessage(`Buy limit not reached. Current market price is ${formatMoney(marketPrice)}.`);
            return;
        }
        if (selectedOrderType === "SELL" && marketPrice < limitPrice) {
            showMessage(`Sell limit not reached. Current market price is ${formatMoney(marketPrice)}.`);
            return;
        }
        price = marketPrice;
    }

    const riskSettings = {};
    if (selectedOrderType === "BUY") {
        for (const [field, label] of [
            ["paperStopLoss", "Stop-loss"],
            ["paperTakeProfit", "Take-profit"]
        ]) {
            const rawValue = document.getElementById(field)?.value.trim() || "";
            const value = rawValue ? Number(rawValue) : null;
            if (rawValue && (!Number.isFinite(value) || value <= 0)) {
                showMessage(`${label} must be a positive price.`);
                return;
            }
            riskSettings[field === "paperStopLoss" ? "stopLoss" : "takeProfit"] = value;
        }
        riskSettings.leverage = leverage;
    }

    const result = executePaperTrade(
        stock,
        selectedOrderType,
        price,
        quantity,
        {
            orderType,
            ...riskSettings,
            ...(selectedOrderType === "SELL" ? { leverage } : {})
        }
    );
    if (result.error) {
        showMessage(result.error);
        return;
    }

    const shareLabel = quantity === 1 ? "share" : "shares";
    showMessage(
        `${selectedOrderType} ${quantity} ${stock} ${shareLabel} at ${formatMoney(price)}`
        + (selectedOrderType === "BUY"
            ? ` using ${leverage}x leverage.`
            : `; ${leverage}x leverage applies to any short shares.`)
        + " Virtual balance updated.",
        true
    );
}


function executePaperTrade(stock, side, price, quantity, options = {}) {
    const holdings = getPaperHoldings();
    const position = holdings[stock] || {
        quantity: 0,
        averagePrice: 0,
        lots: [],
        shortQuantity: 0,
        shortAveragePrice: 0,
        shortLots: []
    };
    position.lots = position.lots || [];
    position.shortLots = position.shortLots || [];
    const balance = getPaperBalance();
    const total = price * quantity;
    let realizedPnl = 0;
    let marginReleased = 0;
    const allocations = [];
    const shortAllocations = [];
    let positionId = options.positionId || null;
    let shortPositionId = null;
    let remaining = quantity;

    if (side === "BUY") {
        const leverage = Number(options.leverage) || 1;
        if (![1, 2, 5, 10].includes(leverage)) {
            return { error: "Choose a supported leverage level." };
        }
        const stopLoss = options.stopLoss ?? null;
        const takeProfit = options.takeProfit ?? null;
        const shortsToClose = options.shortPositionId
            ? position.shortLots.filter(lot => lot.id === options.shortPositionId)
            : position.shortLots.slice().sort((left, right) =>
                Number(left.openedAt) - Number(right.openedAt)
            );
        if (options.shortPositionId && (
            shortsToClose.length === 0
            || Number(shortsToClose[0].quantity) < quantity
        )) {
            return { error: "That open short trade is no longer available to close." };
        }
        const shortCloseQuantity = Math.min(
            quantity,
            shortsToClose.reduce((sum, lot) => sum + Number(lot.quantity), 0)
        );
        remaining = quantity - shortCloseQuantity;
        const requiredMargin = price * remaining / leverage;
        let estimatedMarginReleased = 0;
        let estimatedPnl = 0;
        let estimateRemaining = shortCloseQuantity;
        for (const lot of shortsToClose) {
            if (estimateRemaining <= 0) break;
            const closedQuantity = Math.min(
                estimateRemaining,
                Number(lot.quantity)
            );
            estimatedMarginReleased += (
                Number(lot.entryPrice) * closedQuantity
                / (Number(lot.leverage) || 1)
            );
            estimatedPnl += (
                (Number(lot.entryPrice) - price) * closedQuantity
            );
            estimateRemaining -= closedQuantity;
        }
        const availableAfterCover = balance + estimatedMarginReleased + estimatedPnl;
        if (availableAfterCover < requiredMargin) {
            return { error: "Insufficient virtual balance to cover the short or open this position." };
        }
        if (stopLoss !== null && remaining > 0 && stopLoss >= price) {
            return { error: "Stop loss must be below the entry price." };
        }
        if (takeProfit !== null && remaining > 0 && takeProfit <= price) {
            return { error: "Take profit must be above the entry price." };
        }

        let leftToClose = shortCloseQuantity;
        for (const lot of shortsToClose) {
            if (leftToClose <= 0) break;
            const closedQuantity = Math.min(leftToClose, Number(lot.quantity));
            const lotPnl = (Number(lot.entryPrice) - price) * closedQuantity;
            realizedPnl += lotPnl;
            marginReleased += (
                Number(lot.entryPrice) * closedQuantity
                / (Number(lot.leverage) || 1)
            );
            shortAllocations.push({
                positionId: lot.id,
                quantity: closedQuantity,
                realizedPnl: lotPnl
            });
            lot.quantity = Number(lot.quantity) - closedQuantity;
            leftToClose -= closedQuantity;
        }
        if (remaining > 0) {
            positionId = `trade-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            position.lots.push({
                id: positionId,
                quantity: remaining,
                entryPrice: price,
                leverage,
                stopLoss,
                takeProfit,
                openedAt: Date.now()
            });
        }
        updatePaperPositionTotals(position);
        if (position.quantity === 0 && position.shortQuantity === 0) delete holdings[stock];
        else holdings[stock] = position;
        localStorage.setItem("balance", String(availableAfterCover - requiredMargin));
    }
    else {
        const lotsToClose = options.positionId
            ? position.lots.filter(lot => lot.id === options.positionId)
            : position.lots.slice().sort((left, right) =>
                Number(left.openedAt) - Number(right.openedAt)
            );
        if (options.positionId && (
            lotsToClose.length === 0
            || Number(lotsToClose[0].quantity) < quantity
        )) {
            return { error: "That open trade is no longer available to close." };
        }
        const longCloseQuantity = Math.min(
            quantity,
            lotsToClose.reduce((sum, lot) => sum + Number(lot.quantity), 0)
        );
        remaining = quantity - longCloseQuantity;
        if (options.positionId && remaining > 0) {
            return { error: "That open trade is no longer available to close." };
        }
        const leverage = Number(options.leverage) || 1;
        if (remaining > 0 && ![1, 2, 5, 10].includes(leverage)) {
            return { error: "Choose a supported leverage level." };
        }
        const shortMarginRequired = price * remaining / leverage;
        let estimatedMarginReleased = 0;
        let estimatedPnl = 0;
        let estimateRemaining = longCloseQuantity;
        for (const lot of lotsToClose) {
            if (estimateRemaining <= 0) break;
            const closedQuantity = Math.min(
                estimateRemaining,
                Number(lot.quantity)
            );
            estimatedMarginReleased += (
                Number(lot.entryPrice) * closedQuantity
                / (Number(lot.leverage) || 1)
            );
            estimatedPnl += (
                (price - Number(lot.entryPrice)) * closedQuantity
            );
            estimateRemaining -= closedQuantity;
        }
        if (balance + estimatedMarginReleased + estimatedPnl < shortMarginRequired) {
            return { error: "Insufficient virtual balance to open the short position." };
        }
        remaining = longCloseQuantity;
        for (const lot of lotsToClose) {
            if (remaining <= 0) break;
            const closedQuantity = Math.min(remaining, Number(lot.quantity));
            const entryPrice = Number(lot.entryPrice);
            const leverage = Number(lot.leverage) || 1;
            const lotPnl = (price - entryPrice) * closedQuantity;
            realizedPnl += lotPnl;
            allocations.push({
                positionId: lot.id,
                quantity: closedQuantity,
                realizedPnl: lotPnl
            });
            marginReleased += (entryPrice / leverage) * closedQuantity;
            lot.quantity = Number(lot.quantity) - closedQuantity;
            remaining -= closedQuantity;
        }
        remaining = quantity - longCloseQuantity;
        if (remaining > 0) {
            shortPositionId = `short-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            position.shortLots.push({
                id: shortPositionId,
                quantity: remaining,
                entryPrice: price,
                leverage,
                openedAt: Date.now()
            });
        }
        updatePaperPositionTotals(position);
        if (position.quantity === 0 && position.shortQuantity === 0) delete holdings[stock];
        else holdings[stock] = position;
        localStorage.setItem(
            "balance",
            String(balance + marginReleased + realizedPnl - shortMarginRequired)
        );
    }

    localStorage.setItem(PAPER_HOLDINGS_KEY, JSON.stringify(holdings));
    const trades = getPaperTrades();
    trades.push({
        time: Date.now(),
        stock,
        side,
        orderType: options.orderType || "MARKET",
        price,
        quantity,
        value: total,
        realizedPnl,
        positionId,
        ...(allocations.length ? { allocations } : {}),
        ...(shortAllocations.length ? { shortAllocations } : {}),
        ...(shortPositionId ? { shortPositionId } : {}),
        ...(options.exitReason ? { exitReason: options.exitReason } : {})
    });
    localStorage.setItem(PAPER_TRADES_KEY, JSON.stringify(trades));
    updateBalanceUI();
    updatePaperPortfolio();
    if (side === "BUY") resetPaperRiskInputs();
    return { success: true };
}


function processPaperRiskExits() {
    if (!document.getElementById("paperPositionStatus")) return;

    const holdings = getPaperHoldings();
    for (const [stock, position] of Object.entries(holdings)) {
        const price = getCurrentTradingPrice(stock);
        if (price <= 0) continue;

        for (const lot of [...(position.lots || [])]) {
            const quantity = Number(lot.quantity);
            if (quantity <= 0) continue;
            const stopHit = Number.isFinite(Number(lot.stopLoss))
                && lot.stopLoss !== null
                && price <= Number(lot.stopLoss);
            const targetHit = Number.isFinite(Number(lot.takeProfit))
                && lot.takeProfit !== null
                && price >= Number(lot.takeProfit);
            const leverage = Number(lot.leverage) || 1;
            const liquidationPrice = Number(lot.entryPrice) * (1 - 1 / leverage);
            const liquidationHit = leverage > 1 && price <= liquidationPrice;
            if (!stopHit && !targetHit && !liquidationHit) continue;

            const exitReason = liquidationHit
                ? "LIQUIDATION"
                : stopHit ? "STOP-LOSS" : "TAKE-PROFIT";
            const exitPrice = liquidationHit
                ? Math.max(price, liquidationPrice)
                : price;
            executePaperTrade(stock, "SELL", exitPrice, quantity, {
                orderType: "AUTO",
                positionId: lot.id,
                exitReason
            });
            if (stock === currentTradingSymbol) {
                const message = `${exitReason} triggered at ${formatMoney(exitPrice)}. Trade closed.`;
                setText("positionMessage", message);
            }
        }
        for (const lot of [...(position.shortLots || [])]) {
            const quantity = Number(lot.quantity);
            if (quantity <= 0) continue;
            const leverage = Number(lot.leverage) || 1;
            const liquidationPrice = Number(lot.entryPrice) * (1 + 1 / leverage);
            if (price < liquidationPrice) continue;

            executePaperTrade(stock, "BUY", liquidationPrice, quantity, {
                orderType: "AUTO",
                shortPositionId: lot.id,
                exitReason: "LIQUIDATION"
            });
            if (stock === currentTradingSymbol) {
                setText(
                    "positionMessage",
                    `LIQUIDATION triggered at ${formatMoney(liquidationPrice)}. Short trade closed.`
                );
            }
        }
    }
}


function stopPaperTrade() {
    const selected = getSelectedOpenPaperTrade();
    if (!selected) {
        setText("positionMessage", "Select an open trade to close.");
        return;
    }
    const { stock, lot } = selected;
    const quantity = Number(lot.quantity);
    const price = getCurrentTradingPrice(stock);
    if (price <= 0) {
        setText("positionMessage", "A current market quote is required to close that trade.");
        return;
    }

    const result = executePaperTrade(
        stock,
        "SELL",
        price,
        quantity,
        {
            orderType: "MANUAL",
            positionId: lot.id,
            exitReason: "MANUAL CLOSE"
        }
    );
    if (result.error) {
        setText("positionMessage", result.error);
        return;
    }
    setText(
        "positionMessage",
        `Selected trade closed at ${formatMoney(price)}. Virtual balance updated.`
    );
}


function updatePaperPositionDisplay() {
    const status = document.getElementById("paperPositionStatus");
    const position = getPaperHoldings()[currentTradingSymbol];
    const quantity = Number(position?.quantity) || 0;
    const shortLots = (position?.shortLots || [])
        .filter(lot => Number(lot.quantity) > 0);
    const shortQuantity = Number(position?.shortQuantity) || 0;
    const entryPrice = Number(position?.averagePrice) || 0;
    const currentPrice = getCurrentTradingPrice(currentTradingSymbol);
    const lots = (position?.lots || []).filter(lot => Number(lot.quantity) > 0);
    refreshOpenPaperTrades();
    updateSelectedTradeSummary();

    if (!position || (quantity <= 0 && shortQuantity <= 0)) {
        if (status) {
            status.innerText = "NO OPEN POSITION";
            status.classList.remove("is-up", "is-down");
        }
    }
    else if (status) {
        if (currentPrice > 0) {
            const selected = getSelectedOpenPaperTrade();
            const selectedLot = selected?.stock === currentTradingSymbol
                ? selected.lot
                : null;
            const activeLots = selectedLot
                ? [selectedLot]
                : quantity > 0 ? lots : shortLots;
            const displayQuantity = activeLots.reduce(
                (total, lot) => total + Number(lot.quantity),
                0
            );
            const pnl = activeLots.reduce(
                (total, lot) => total + (quantity > 0
                    ? (currentPrice - Number(lot.entryPrice)) * Number(lot.quantity)
                    : (Number(lot.entryPrice) - currentPrice) * Number(lot.quantity)),
                0
            );
            const margin = activeLots.reduce(
                (total, lot) => total + (
                    Number(lot.entryPrice) * Number(lot.quantity)
                    / (Number(lot.leverage) || 1)
                ),
                0
            );
            const pnlPercent = margin > 0 ? (pnl / margin) * 100 : 0;
            const state = pnl > 0 ? "UP" : pnl < 0 ? "DOWN" : "AT ENTRY";
            const scope = selectedLot
                ? "SELECTED TRADE"
                : `${quantity > 0 ? "LONG" : "SHORT"} ${displayQuantity}`;
            status.innerText = `${scope} · ${state} ${formatSignedMoney(pnl)} (${pnlPercent >= 0 ? "+" : ""}${pnlPercent.toFixed(2)}%)`;
            status.classList.toggle("is-up", pnl > 0);
            status.classList.toggle("is-down", pnl < 0);
        }
        else {
            status.innerText = quantity > 0
                ? `LONG ${quantity} · ENTRY ${formatMoney(entryPrice)}`
                : `SHORT ${shortQuantity} · ENTRY ${formatMoney(position.shortAveragePrice)}`;
            status.classList.remove("is-up", "is-down");
        }
    }

    if (!candleSeries) {
        paperPositionOverlayKey = "";
        return;
    }

    const hasOpenPosition = quantity > 0 || shortQuantity > 0;
    const overlay = hasOpenPosition
        ? JSON.stringify([currentTradingSymbol, lots.map(lot => ({
            id: lot.id,
            quantity: lot.quantity,
            entryPrice: lot.entryPrice,
            stopLoss: lot.stopLoss,
            takeProfit: lot.takeProfit
        })), shortLots.map(lot => ({
            id: lot.id,
            quantity: lot.quantity,
            entryPrice: lot.entryPrice
        }))])
        : `${currentTradingSymbol}|none`;
    if (overlay === paperPositionOverlayKey) return;

    if (candleSeries) {
        paperPositionPriceLines.forEach(line => {
            try {
                candleSeries.removePriceLine(line);
            }
            catch (error) {
                console.warn("Unable to remove paper position line:", error);
            }
        });
    }
    paperPositionPriceLines = [];
    paperPositionOverlayKey = overlay;

    if (!hasOpenPosition) return;
    const addPriceLine = (price, title, color) => {
        if (!Number.isFinite(Number(price)) || Number(price) <= 0) return;
        paperPositionPriceLines.push(candleSeries.createPriceLine({
            price: Number(price),
            color,
            lineWidth: 2,
            axisLabelVisible: true,
            title
        }));
    };
    lots.forEach((lot, index) => {
        const label = `#${index + 1}`;
        addPriceLine(lot.entryPrice, `ENTRY ${label}`, "#e8c76a");
        addPriceLine(lot.stopLoss, `STOP ${label}`, "#ff6b63");
        addPriceLine(lot.takeProfit, `TARGET ${label}`, "#42dfa0");
    });
    shortLots.forEach((lot, index) => {
        addPriceLine(lot.entryPrice, `SHORT ENTRY #${index + 1}`, "#e8c76a");
    });
}


function updateSelectedTradeSummary() {
    const selected = getSelectedOpenPaperTrade();
    const pnlElement = document.getElementById("selectedTradePnl");
    const statusElement = document.getElementById("selectedTradeStatus");

    if (!selected) {
        setText("selectedTradePnl", "--");
        setText("selectedTradePnlPercent", "Select an open trade");
        setText("selectedTradeEntryPrice", "--");
        setText("selectedTradeMarkPrice", "--");
        setText("selectedTradeQuantity", "--");
        setText("selectedTradeLeverage", "--");
        if (statusElement) {
            statusElement.innerText = "NO TRADE SELECTED";
            statusElement.classList.remove("is-up", "is-down");
        }
        if (pnlElement) pnlElement.classList.remove("is-up", "is-down");
        return;
    }

    const { stock, lot } = selected;
    const entryPrice = Number(lot.entryPrice);
    const quantity = Number(lot.quantity);
    const leverage = Number(lot.leverage) || 1;
    const markPrice = getCurrentTradingPrice(stock);
    setText("selectedTradeEntryPrice", formatMoney(entryPrice));
    setText("selectedTradeMarkPrice", markPrice > 0 ? formatMoney(markPrice) : "--");
    setText("selectedTradeQuantity", quantity);
    setText("selectedTradeLeverage", `${leverage}x`);

    if (markPrice <= 0) {
        setText("selectedTradePnl", "--");
        setText("selectedTradePnlPercent", "Waiting for a live quote");
        if (statusElement) {
            statusElement.innerText = `${stock} · WAITING FOR PRICE`;
            statusElement.classList.remove("is-up", "is-down");
        }
        if (pnlElement) pnlElement.classList.remove("is-up", "is-down");
        return;
    }

    const pnl = (markPrice - entryPrice) * quantity;
    const margin = entryPrice * quantity / leverage;
    const pnlPercent = margin > 0 ? (pnl / margin) * 100 : 0;
    const state = pnl > 0 ? "is-up" : pnl < 0 ? "is-down" : "";
    setText("selectedTradePnl", formatSignedMoney(pnl));
    setText(
        "selectedTradePnlPercent",
        `${pnlPercent >= 0 ? "+" : ""}${pnlPercent.toFixed(2)}% on margin`
    );
    if (pnlElement) pnlElement.classList.toggle("is-up", state === "is-up");
    if (pnlElement) pnlElement.classList.toggle("is-down", state === "is-down");
    if (statusElement) {
        statusElement.innerText = `${stock} · ${pnl > 0 ? "RUNNING PROFIT" : pnl < 0 ? "RUNNING LOSS" : "AT ENTRY"}`;
        statusElement.classList.toggle("is-up", state === "is-up");
        statusElement.classList.toggle("is-down", state === "is-down");
    }
}

/* =====================================================
   TRADEIQ PAPER TRADING TERMINAL
   STEP 1 - CANDLESTICK CHART + TRADING UI
===================================================== */

let tradingChart = null;
let candleSeries = null;

let currentTradingSymbol = "RELIANCE";
let currentTimeframe = "1min";

let chartData = [];
let chartHistoryRequest = 0;

const chartIntervals = {
    "1min": { interval: "1m", label: "1m" },
    "5min": { interval: "5m", label: "5m" },
    "15min": { interval: "15m", label: "15m" },
    "1h": { interval: "1H", label: "1H" },
    "1day": { interval: "1D", label: "1D" }
};


/* =====================================================
   STOCK NAME
===================================================== */

const stockNames = {
    "RELIANCE": "RELIANCE INDUSTRIES",
    "TCS": "TCS",
    "INFY": "INFOSYS",
    "HDFCBANK": "HDFC BANK",
    "ICICIBANK": "ICICI BANK",
    "SBIN": "STATE BANK OF INDIA",
    "HINDUNILVR": "HINDUSTAN UNILEVER",
    "WIPRO": "WIPRO",
    "ITC": "ITC",
    "AXISBANK": "AXIS BANK",
    "KOTAKBANK": "KOTAK MAHINDRA BANK",
    "LT": "LARSEN & TOUBRO"
};


/* =====================================================
   GET CURRENT STOCK
===================================================== */

function getSelectedPaperStock() {

    const select =
        document.getElementById("paperStock");

    if (!select) return currentTradingSymbol;

    return select.value;

}


/* =====================================================
   GET CURRENT MARKET PRICE
===================================================== */

function getCurrentTradingPrice(symbol) {

    const stock =
        marketData.find(
            item => item.symbol === symbol
        );

    if (stock && Number(stock.price) > 0) {
        return Number(stock.price);
    }

    return 0;

}


/* =====================================================
   INITIALIZE CANDLESTICK CHART
===================================================== */

function initializeTradingChart() {

    const container =
        document.getElementById(
            "candlestickChart"
        );

    if (!container) return;


    /* Prevent duplicate chart */

    if (tradingChart) {

        try {
            tradingChart.remove();
        } catch (error) {
            console.log(error);
        }

        tradingChart = null;
        candleSeries = null;
        paperPositionPriceLines = [];
        paperPositionOverlayKey = "";

    }


    /* Remove loading screen */

    container.innerHTML = "";


    /* Create chart */

    tradingChart =
        LightweightCharts.createChart(
            container,
            {
                width: container.clientWidth,
                height: 500,

                layout: {
                    background: {
                        type: "solid",
                        color: "#0b0f14"
                    },

                    textColor: "#aeb7c4"
                },

                grid: {
                    vertLines: {
                        color: "#1a2029"
                    },

                    horzLines: {
                        color: "#1a2029"
                    }
                },

                rightPriceScale: {
                    borderColor: "#2a3038"
                },

                timeScale: {
                    borderColor: "#2a3038",

                    timeVisible: true,

                    secondsVisible: false
                },

                crosshair: {
                    mode: LightweightCharts.CrosshairMode.Normal
                }
            }
        );


    /* Create candlestick series */

    candleSeries =
        tradingChart.addSeries(
            LightweightCharts.CandlestickSeries,
            {
                upColor: "#00c853",
                downColor: "#ff4538",

                borderUpColor: "#00c853",
                borderDownColor: "#ff4538",

                wickUpColor: "#00c853",
                wickDownColor: "#ff4538"
            }
        );


    loadHistoricalCandles();


    /* Responsive chart */

    window.addEventListener(
        "resize",
        resizeTradingChart
    );

}


async function loadHistoricalCandles() {
    if (!candleSeries) return;

    const requestId = ++chartHistoryRequest;
    const timeframe = chartIntervals[currentTimeframe];
    const status = document.getElementById("chartDataStatus");

    if (!timeframe || !stockNames[currentTradingSymbol]) {
        if (status) status.innerText = "OHLC data unavailable for this symbol";
        return;
    }

    if (status) status.innerText = "Loading historical OHLC...";

    const params = new URLSearchParams({
        stock: currentTradingSymbol,
        interval: timeframe.interval
    });

    try {
        const response = await fetch(
            `${CANDLE_API_URL}?${params}`,
            { cache: "no-store" }
        );
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Market history request failed");

        const candles = (payload.candles || []).filter(candle =>
            Number.isInteger(candle.time)
            && [candle.open, candle.high, candle.low, candle.close]
                .every(value => Number.isFinite(value) && value > 0)
        );

        if (!candles.length) throw new Error("No complete OHLC bars are available");
        if (requestId !== chartHistoryRequest) return;

        chartData = candles;
        candleSeries.setData(chartData);
        tradingChart.timeScale().fitContent();
        updatePaperPositionDisplay();
        if (status) {
            status.innerText = `${payload.source || "Delayed OHLC"} · ${timeframe.label}`;
        }

        const latest = candles[candles.length - 1];
        setText("stockOpen", formatMoney(latest.open));
        setText("stockHigh", formatMoney(latest.high));
        setText("stockLow", formatMoney(latest.low));
    }
    catch (error) {
        if (requestId !== chartHistoryRequest) return;
        console.error("Unable to load historical OHLC:", error);
        chartData = [];
        candleSeries.setData([]);
        updatePaperPositionDisplay();
        if (status) status.innerText = `OHLC unavailable: ${error.message}`;
    }
}


function initializeLivePriceStream() {
    if (!window.EventSource || marketPriceStream) return;

    const status = document.getElementById("marketFeedStatus");
    marketPriceStream = new EventSource(`${API_URL}/api/stream`);

    marketPriceStream.addEventListener("status", event => {
        const feedStatus = JSON.parse(event.data);
        liveMarketFeedActive = Boolean(feedStatus.live);
        if (status) {
            status.innerText = feedStatus.live ? "LIVE PRICES" : "DELAYED PRICES";
            status.title = feedStatus.message || "";
        }
    });

    marketPriceStream.addEventListener("quotes", event => {
        const quotes = JSON.parse(event.data);
        const quoteList = Array.isArray(quotes) ? quotes : [quotes];
        let changed = false;

        quoteList.forEach(quote => {
            const symbol = quote.frontendSymbol;
            const price = Number(quote.price);
            if (!symbol || !Number.isFinite(price) || price <= 0) return;

            const normalized = {
                symbol,
                price,
                change: Number(quote.changePercent) || 0,
                status: quote.status || "success"
            };
            const existing = marketData.find(item => item.symbol === symbol);
            if (existing) Object.assign(existing, normalized);
            else marketData.push(normalized);
            changed = true;
        });

        if (changed) {
            liveMarketFeedActive = true;
            if (status) status.innerText = "LIVE PRICES";
            updateMarketUI();
        }
    });

    marketPriceStream.onerror = () => {
        liveMarketFeedActive = false;
        if (status) status.innerText = "RECONNECTING PRICES";
    };
}


async function refreshSelectedMarketPrice() {
    if (
        liveMarketFeedActive
        || !document.getElementById("candlestickChart")
    ) {
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/api/live/${encodeURIComponent(currentTradingSymbol)}`,
            { cache: "no-store" }
        );
        const quote = await response.json();
        if (!response.ok) throw new Error(quote.error || "Price refresh failed");
        const price = Number(quote.price);
        if (!Number.isFinite(price) || price <= 0) return;

        const normalized = {
            symbol: currentTradingSymbol,
            price,
            change: Number(quote.changePercent) || 0,
            status: quote.status || "success",
            source: quote.source
        };
        const existing = marketData.find(
            item => item.symbol === currentTradingSymbol
        );
        if (existing) Object.assign(existing, normalized);
        else marketData.push(normalized);

        const status = document.getElementById("marketFeedStatus");
        if (status && !liveMarketFeedActive) {
            status.innerText = quote.source || "DELAYED PRICE DATA";
        }
        updateMarketUI();
    }
    catch (error) {
        console.warn("Selected market price refresh failed:", error);
    }
}


async function refreshOpenPositionPrices() {
    if (
        !document.getElementById("paperPositionStatus")
        || positionPriceRefreshInFlight
    ) {
        return;
    }

    const symbols = [...new Set(
        Object.entries(getPaperHoldings())
            .filter(([, position]) => Number(position.quantity) > 0)
            .map(([symbol]) => symbol)
    )];
    if (!symbols.length) return;

    positionPriceRefreshInFlight = true;
    try {
        const results = await Promise.allSettled(symbols.map(async symbol => {
            const response = await fetch(
                `${API_URL}/api/live/${encodeURIComponent(symbol)}`,
                { cache: "no-store" }
            );
            const quote = await response.json();
            if (!response.ok) throw new Error(quote.error || "Price refresh failed");

            const price = Number(quote.price);
            if (!Number.isFinite(price) || price <= 0) return null;
            return {
                symbol,
                price,
                change: Number(quote.changePercent ?? quote.change) || 0,
                status: quote.status || "success",
                source: quote.source
            };
        }));

        let changed = false;
        results.forEach(result => {
            if (result.status !== "fulfilled" || !result.value) return;
            const quote = result.value;
            const existing = marketData.find(item => item.symbol === quote.symbol);
            if (existing) Object.assign(existing, quote);
            else marketData.push(quote);
            changed = true;
        });

        if (changed) updateMarketUI();
    }
    finally {
        positionPriceRefreshInFlight = false;
    }
}


/* =====================================================
   CHANGE COMPANY
===================================================== */

function changeTradingStock() {

    const select =
        document.getElementById(
            "paperStock"
        );

    if (!select) return;


    currentTradingSymbol =
        select.value;

    resetPaperRiskInputs();

    const priceInput = document.getElementById("paperPrice");
    if (priceInput) priceInput.dataset.userEdited = "false";


    localStorage.setItem(
        "selectedPaperStock",
        currentTradingSymbol
    );


    const companyName =
        stockNames[
            currentTradingSymbol
        ] ||
        currentTradingSymbol;


    /* Update company name */

    setText(
        "selectedStockName",
        companyName
    );


    setText(
        "chartStockName",
        currentTradingSymbol
    );


    /* Update current price */

    updateTradingPriceUI();


    /* Update order button */

    updatePaperExecuteButton();


    loadHistoricalCandles();

}


/* =====================================================
   UPDATE LIVE PRICE UI
===================================================== */

function updateTradingPriceUI() {

    const symbol =
        currentTradingSymbol;


    const stock =
        marketData.find(
            item =>
                item.symbol === symbol
        );


    if (!stock) return;


    const price =
        Number(stock.price) || 0;


    const change =
        Number(stock.change) || 0;


    setText(
        "livePrice",
        formatMoney(price)
    );


    setText(
        "orderMarketPrice",
        formatMoney(price)
    );


    const priceInput = document.getElementById("paperPrice");
    const orderType = document.getElementById("paperOrderType")?.value || "MARKET";
    if (
        priceInput
        && (orderType === "MARKET" || priceInput.dataset.userEdited !== "true")
    ) {
        priceInput.value = price > 0 ? price.toFixed(2) : "";
    }


    const changeElement =
        document.getElementById(
            "priceChange"
        );


    if (changeElement) {

        changeElement.innerText =
            `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`;

        changeElement.className =
            change >= 0
                ? "price-positive"
                : "price-negative";

    }


    updatePaperOrderTotal();

}


function updatePaperOrderType() {
    const orderType = document.getElementById("paperOrderType")?.value || "MARKET";
    const priceInput = document.getElementById("paperPrice");
    if (!priceInput) return;

    priceInput.readOnly = orderType === "MARKET";
    priceInput.setAttribute(
        "aria-label",
        orderType === "MARKET" ? "Current market price" : "Limit price"
    );
    if (orderType === "MARKET") priceInput.dataset.userEdited = "false";
    updateTradingPriceUI();
    updatePaperOrderTotal();
}


/* =====================================================
   UPDATE ORDER TOTAL
===================================================== */

function updatePaperOrderTotal() {

    const marketPrice = getCurrentTradingPrice(currentTradingSymbol);
    const orderType = document.getElementById("paperOrderType")?.value || "MARKET";
    const limitPrice = Number(document.getElementById("paperPrice")?.value) || 0;
    const orderPrice = orderType === "MARKET" ? marketPrice : limitPrice;


    const quantity =
        Number(
            document.getElementById(
                "paperQuantity"
            )?.value
        ) || 0;


    const leverage = Number(document.getElementById("paperLeverage")?.value) || 1;
    const isBuy = selectedOrderType === "BUY";
    const orderQuantity = isBuy ? quantity * leverage : quantity;
    const total = orderPrice * orderQuantity;
    const stock = document.getElementById("paperStock")?.value;
    const position = getPaperHoldings()[stock] || {};
    const shortQuantityToOpen = isBuy
        ? 0
        : Math.max(0, quantity - (Number(position.quantity) || 0));
    const buyQuantityToOpen = isBuy
        ? Math.max(0, orderQuantity - (Number(position.shortQuantity) || 0))
        : 0;
    const requiredMargin = isBuy
        ? orderPrice * buyQuantityToOpen / leverage
        : orderPrice * shortQuantityToOpen / leverage;
    const orderShareLabel = orderQuantity === 1 ? "share" : "shares";
    const sellShareLabel = quantity === 1 ? "share" : "shares";
    const shortShareLabel = shortQuantityToOpen === 1 ? "share" : "shares";


    setText(
        "paperOrderTotal",
        formatMoney(total)
    );

    setText(
        "paperRequiredMargin",
        requiredMargin > 0 ? formatMoney(requiredMargin) : "N/A"
    );

    const leverageExplanation = document.getElementById("leverageExplanation");
    if (leverageExplanation && orderPrice > 0) {
        leverageExplanation.innerText = isBuy
            ? `At ${leverage}x, buy ${orderQuantity} ${orderShareLabel} with ${formatMoney(requiredMargin)} margin; exposure is ${formatMoney(total)}.`
            : shortQuantityToOpen > 0
                ? `Sell ${quantity} ${sellShareLabel}; existing long shares close first, then ${shortQuantityToOpen} short ${shortShareLabel} at ${leverage}x leverage reserve ${formatMoney(requiredMargin)} margin.`
                : `Sell ${quantity} ${sellShareLabel} from your existing long position.`;
    }


    setText(
        "orderQuantity",
        orderQuantity
    );


    setText(
        "orderMarketPrice",
        formatMoney(marketPrice)
    );

}


/* =====================================================
   UPDATE BUY / SELL BUTTON
===================================================== */

function updatePaperExecuteButton() {

    const button =
        document.getElementById(
            "executePaperTrade"
        );


    if (!button) return;


    const symbol =
        currentTradingSymbol;

    const leverageSelect = document.getElementById("paperLeverage");
    const quantityLabel = document.getElementById("paperQuantityLabel");
    if (leverageSelect) leverageSelect.disabled = false;
    if (quantityLabel) {
        quantityLabel.innerText = selectedOrderType === "BUY"
            ? "Base shares"
            : "Shares to sell";
    }


    if (selectedOrderType === "BUY") {

        button.innerText =
            `BUY ${symbol}`;

        button.classList.remove(
            "sell-order-button"
        );

    }

    else {

        button.innerText =
            `SELL ${symbol}`;

        button.classList.add(
            "sell-order-button"
        );

    }

    updatePaperOrderTotal();

}


/* =====================================================
   CHANGE BUY / SELL
===================================================== */

function selectOrderType(type) {

    if (
        type !== "BUY" &&
        type !== "SELL"
    ) {
        return;
    }


    selectedOrderType =
        type;


    const buy =
        document.getElementById(
            "paperBuyButton"
        );


    const sell =
        document.getElementById(
            "paperSellButton"
        );


    if (buy) {

        buy.classList.toggle(
            "active",
            type === "BUY"
        );
        buy.setAttribute("aria-pressed", String(type === "BUY"));

    }


    if (sell) {

        sell.classList.toggle(
            "active",
            type === "SELL"
        );
        sell.setAttribute("aria-pressed", String(type === "SELL"));

    }


    /* Also support old trading page */

    const oldBuy =
        document.getElementById(
            "buyButton"
        );


    const oldSell =
        document.getElementById(
            "sellButton"
        );


    if (oldBuy && oldSell) {

        oldBuy.classList.toggle(
            "active",
            type === "BUY"
        );

        oldSell.classList.toggle(
            "active",
            type === "SELL"
        );

    }


    updatePaperExecuteButton();

}


/* =====================================================
   CHANGE TIMEFRAME
===================================================== */

function changeTimeframe(
    timeframe,
    button
) {

    currentTimeframe =
        timeframe;


    document
        .querySelectorAll(
            ".timeframe"
        )
        .forEach(
            item => {
                const isSelected = item === button;
                item.classList.toggle("active", isSelected);
                item.setAttribute("aria-pressed", String(isSelected));
            }
        );


    /* Reload chart */

    loadHistoricalCandles();

}


/* =====================================================
   RESIZE CHART
===================================================== */

function resizeTradingChart() {

    const container =
        document.getElementById(
            "candlestickChart"
        );


    if (
        !container ||
        !tradingChart
    ) {
        return;
    }


    tradingChart.resize(
        container.clientWidth,
        500
    );

}


/* =====================================================
   UPDATE CURRENT CANDLE
===================================================== */

function updateCurrentCandle(
    price
) {

    if (
        !candleSeries ||
        !price ||
        price <= 0
    ) {
        return;
    }


    const now =
        Math.floor(
            Date.now() / 1000
        );


    let interval = 60;


    if (currentTimeframe === "5min") {
        interval = 300;
    }

    else if (currentTimeframe === "15min") {
        interval = 900;
    }

    else if (currentTimeframe === "1h") {
        interval = 3600;
    }

    else if (currentTimeframe === "1day") {
        interval = 86400;
    }


    let candleTime;
    if (currentTimeframe === "1h" || currentTimeframe === "1day") {
        const dateParts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(new Date(now * 1000));
        const part = Object.fromEntries(
            dateParts.map(item => [item.type, item.value])
        );
        const sessionOpen = Date.UTC(
            Number(part.year),
            Number(part.month) - 1,
            Number(part.day),
            3,
            45
        ) / 1000;
        candleTime = currentTimeframe === "1day"
            ? sessionOpen
            : sessionOpen + Math.max(0, Math.floor((now - sessionOpen) / interval)) * interval;
    }
    else {
        candleTime = Math.floor(now / interval) * interval;
    }


    const lastCandle =
        chartData[
            chartData.length - 1
        ];


    /* New candle */

    if (
        !lastCandle ||
        candleTime >
        lastCandle.time
    ) {

        const newCandle = {

            time: candleTime,

            open: price,

            high: price,

            low: price,

            close: price

        };


        chartData.push(
            newCandle
        );


        candleSeries.update(
            newCandle
        );


        return;

    }


    /* Update existing candle */

    const updatedCandle = {

        time:
            lastCandle.time,

        open:
            lastCandle.open,

        high:
            Math.max(
                lastCandle.high,
                price
            ),

        low:
            Math.min(
                lastCandle.low,
                price
            ),

        close:
            price

    };


    chartData[
        chartData.length - 1
    ] = updatedCandle;


    candleSeries.update(
        updatedCandle
    );

}


/* =====================================================
   INITIALIZE PAPER TERMINAL
===================================================== */

function initializePaperTerminal() {

    const chart =
        document.getElementById(
            "candlestickChart"
        );


    /*
       Only run on Paper Trading page.
    */

    if (!chart) return;


    const savedStock =
        localStorage.getItem(
            "selectedPaperStock"
        );


    const select =
        document.getElementById(
            "paperStock"
        );


    if (
        savedStock &&
        select
    ) {

        const option =
            Array.from(
                select.options
            ).find(
                item =>
                    item.value ===
                    savedStock
            );


        if (option) {

            select.value =
                savedStock;

        }

    }


    currentTradingSymbol =
        select?.value ||
        "RELIANCE";


    if (window.LightweightCharts) initializeTradingChart();
    else {
        const status = document.getElementById("chartDataStatus");
        if (status) status.innerText = "Chart library failed to load";
    }


    updateTradingPriceUI();


    updatePaperExecuteButton();


    /* Quantity listener */

    const quantity =
        document.getElementById(
            "paperQuantity"
        );


    if (quantity) {

        quantity.addEventListener(
            "input",
            updatePaperOrderTotal
        );

    }


    /* Price listener */

    const price =
        document.getElementById(
            "paperPrice"
        );


    if (price) {

        price.addEventListener(
            "input",
            updatePaperOrderTotal
        );

    }


    updatePaperOrderTotal();

}


/* =====================================================
   LIVE CHART UPDATE FROM MARKET DATA
===================================================== */

function updatePaperTerminalFromMarket() {

    if (
        !document.getElementById(
            "candlestickChart"
        )
    ) {
        return;
    }


    const price =
        getCurrentTradingPrice(
            currentTradingSymbol
        );


    if (!price) return;


    updateTradingPriceUI();


    updateCurrentCandle(
        price
    );

}
/* =====================================================
   BALANCE
===================================================== */

function updateBalanceUI() {

    const balance = getPaperBalance();

    const formatted =
        formatMoney(balance);


    setText(
        "navBalance",
        formatted
    );


    setText(
        "dashboardBalance",
        formatted
    );


    setText(
        "portfolioBalance",
        formatted
    );

}


/* =====================================================
   DASHBOARD USER
===================================================== */

const dashboardUser =
    document.getElementById(
        "dashboardUser"
    );


if (dashboardUser) {

    const username =
        localStorage.getItem(
            "username"
        ) || "Trader";


    dashboardUser.innerText =
        username;

}


/* =====================================================
   START
===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        updateBalanceUI();

        updateMarketSessionUI();
        window.setInterval(updateMarketSessionUI, 60000);

        updatePaperPortfolio();

        loadOrderBook();


        /* =============================================
           OLD PAPER TRADING ELEMENTS
        ============================================= */

        const paperStock =
            document.getElementById(
                "paperStock"
            );

        const paperPrice =
            document.getElementById(
                "paperPrice"
            );

        const paperQuantity =
            document.getElementById(
                "paperQuantity"
            );
        const paperOrderType = document.getElementById("paperOrderType");
        const openPaperTrade = document.getElementById("openPaperTrade");
        const paperLeverage = document.getElementById("paperLeverage");


        if (paperStock) {

            paperStock.addEventListener(
                "change",
                function () {

                    changeTradingStock();

                }
            );

        }

        if (paperOrderType) {
            paperOrderType.addEventListener("change", updatePaperOrderType);
        }

        if (paperLeverage) {
            paperLeverage.addEventListener("change", updatePaperOrderTotal);
        }

        if (openPaperTrade) {
            openPaperTrade.addEventListener("change", handleOpenPaperTradeSelection);
        }


        if (paperPrice) {

            paperPrice.addEventListener(
                "input",
                function () {

                    paperPrice.dataset.userEdited =
                        "true";

                    updatePaperOrderTotal();

                }
            );

        }


        if (paperQuantity) {

            paperQuantity.addEventListener(
                "input",
                updatePaperOrderTotal
            );

        }


        updatePaperOrderTotal();


        /* =============================================
           START PAPER TRADING TERMINAL
        ============================================= */

        initializePaperTerminal();
        updatePaperOrderType();


        /* =============================================
           LOAD MARKET DATA
        ============================================= */

        getMarketData();
          initializeLivePriceStream();
        window.setInterval(refreshSelectedMarketPrice, 60000);
                refreshOpenPositionPrices();
                window.setInterval(refreshOpenPositionPrices, 30000);

    }
);