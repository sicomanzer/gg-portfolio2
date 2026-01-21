import yahooFinance from 'yahoo-finance2';
import * as cheerio from 'cheerio';

export interface StockData {
    symbol: string;
    price: number;
    pe: number;
    pbv: number;
    de: number;
    roe: number;
    eps: number;
    dividend: number;
    yield: number;
    beta: number;
    growth?: number;
    requiredReturn?: number;
    payoutRatio?: number;
}

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function fetchSetData(symbol: string): Promise<Partial<StockData> | null> {
    try {
        // Attempt to scrape SET Factsheet or Quote page
        // Note: SET website is heavily dynamic. We will try a legacy URL or main quote page.
        const url = `https://www.set.or.th/en/market/product/stock/quote/${symbol.toUpperCase()}/price`;
        const response = await fetch(url, {
            headers: {
                'User-Agent': USER_AGENT
            }
        });

        if (!response.ok) return null;

        const html = await response.text();
        const $ = cheerio.load(html);

        // Selectors are hypothetical as SET is dynamic. 
        // We strive to find data if SSR'd.
        // If this fails, we rely on Yahoo.

        // Example: Looking for Price in a specific container
        // This part is extremely brittle without confirmed selectors.
        // For this implementation, we will perform a safe fallback.

        return null;
    } catch (error) {
        console.error("SET Scraping Error:", error);
        return null;
    }
}

async function fetchYahooData(symbol: string): Promise<Partial<StockData> | null> {
    try {
        const symbolBk = symbol.toUpperCase().endsWith('.BK') ? symbol.toUpperCase() : `${symbol.toUpperCase()}.BK`;
        console.log(`[Yahoo] Fetching data for ${symbolBk}...`);

        const yf = typeof yahooFinance === 'function' ? new (yahooFinance as any)() : yahooFinance;

        const quote = await yf.quoteSummary(symbolBk, {
            modules: ['price', 'summaryDetail', 'financialData', 'defaultKeyStatistics', 'earningsTrend']
        }) as any;

        // console.log(`[Yahoo] Raw quote for ${symbolBk}:`, JSON.stringify(quote, null, 2));

        const price = quote.price?.regularMarketPrice || 0;
        const pe = quote.summaryDetail?.trailingPE || 0;
        const pbv = quote.defaultKeyStatistics?.priceToBook || 0;
        const de = quote.financialData?.debtToEquity ? quote.financialData.debtToEquity / 100 : 0;
        const roe = quote.financialData?.returnOnEquity || 0;
        const eps = quote.defaultKeyStatistics?.trailingEps || 0;
        const divRate = quote.summaryDetail?.dividendRate || 0;
        const divYield = quote.summaryDetail?.dividendYield ? quote.summaryDetail.dividendYield * 100 : 0;
        const beta = quote.defaultKeyStatistics?.beta || 1.0; // Default beta 1 if missing

        // --- Logic: Required Return (CAPM) ---
        // Risk Free (Thai Gov Bond 10Y) ~ 2.8% -> Adjusted to 3.2% for conservative view
        // Market Risk Premium (Thai Equity) ~ 8.0% (Higher risk than US)
        // Formula: r = Rf + Beta * (Rm - Rf)
        const riskFree = 3.2;
        const riskPremium = 8.0;

        let requiredReturn = riskFree + (beta * riskPremium);

        // Clamp: Min 9% (Realistic floor for Thai Stocks), Max 18%
        // If calculated is lower than 9%, force it to 9%.
        requiredReturn = Math.max(9.0, Math.min(18.0, requiredReturn));

        // --- Logic: Growth (g) ---
        // Priority 1: Analyst Estimates (earningsTrend.trend[4].growth) -> "Next 5 Years (per annum)"
        // Priority 2: Earnings Growth (financialData.earningsGrowth)
        // Priority 3: Sustainable Growth Rate (SGR) = ROE * (1 - PayoutRatio)
        let growth = 3.0; // Default safe fallback

        const trends = quote.earningsTrend?.trend || [];
        const next5Y = trends.find((t: any) => t.period === '5y');

        if (next5Y && next5Y.growth) {
            growth = next5Y.growth * 100; // Yahoo returns 0.12 for 12%
        } else if (quote.financialData?.earningsGrowth) {
            growth = quote.financialData.earningsGrowth * 100;
        } else if (roe > 0) {
            // Fallback SGR
            const payoutRatio = quote.summaryDetail?.payoutRatio || 0.4; // Default 40% payout if unknown
            growth = (roe * (1 - payoutRatio)) * 100;
        }

        const payoutRatio = quote.summaryDetail?.payoutRatio ? quote.summaryDetail.payoutRatio * 100 : 0;

        // Clamp Growth: Conservative DDM requires g < r (usually).
        // Let's cap growth at 8% max for automatic filling to be safe, 
        // or ensure it is at least 2% lower than r.
        const maxGrowth = requiredReturn - 2.0;
        if (growth > maxGrowth) growth = maxGrowth;
        if (growth < 0) growth = 0; // Negative growth breaks DDM usually (fair price becomes tiny), let's floor at 0 or 1.

        return {
            price,
            pe,
            pbv,
            de: quote.financialData?.debtToEquity ? quote.financialData.debtToEquity / 100 : 0,
            roe: roe * 100,
            eps,
            dividend: divRate,
            yield: divYield,
            beta,
            requiredReturn: Number(requiredReturn.toFixed(2)),
            growth: Number(growth.toFixed(2)),
            payoutRatio: Number(payoutRatio.toFixed(2))
        };
    } catch (error) {
        console.error("Yahoo Finance Error:", error);
        return null;
    }
}

async function fetchGoogleData(symbol: string): Promise<Partial<StockData> | null> {
    console.log(`[Google] Fetching data for ${symbol}...`);
    // Placeholder for Google scraping if needed.
    // Given the complexity and reliability, Yahoo is preferred for fallback.
    return null;
}

export async function getStockData(symbol: string): Promise<StockData> {
    // Waterfall: SET -> Yahoo -> Google
    // Merging Logic:
    // Price: SET > Yahoo
    // PE/PBV: SET > Yahoo
    // Others: Yahoo > Google

    const [setData, yahooData] = await Promise.all([
        fetchSetData(symbol),
        fetchYahooData(symbol)
    ]);

    // Default structure
    const result: StockData = {
        symbol: symbol.toUpperCase(),
        price: 0,
        pe: 0,
        pbv: 0,
        de: 0,
        roe: 0,
        eps: 0,
        dividend: 0,
        yield: 0,
        beta: 0
    };

    if (yahooData) {
        Object.assign(result, yahooData);
    }

    if (setData) {
        if (setData.price) result.price = setData.price;
        if (setData.pe) result.pe = setData.pe;
        if (setData.pbv) result.pbv = setData.pbv;
    }

    return result;
}
