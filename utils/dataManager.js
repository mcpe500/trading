class DataManager {
  constructor(yahooFinance) {
    this.yahooFinance = yahooFinance;
  }

  async getQuote(symbol) {
    try {
      const quote = await this.yahooFinance.quote(symbol);
      
      // Check if we got valid data
      if (!quote || (quote.symbol === undefined && quote.quoteType === undefined)) {
        throw new Error(`No data found for symbol: ${symbol}`);
      }
      
      return {
        symbol: quote.symbol || symbol,
        name: quote.longName || quote.shortName || symbol,
        price: quote.regularMarketPrice !== undefined ? quote.regularMarketPrice : null,
        previousClose: quote.regularMarketPreviousClose !== undefined ? quote.regularMarketPreviousClose : null,
        open: quote.regularMarketOpen !== undefined ? quote.regularMarketOpen : null,
        dayHigh: quote.regularMarketDayHigh !== undefined ? quote.regularMarketDayHigh : null,
        dayLow: quote.regularMarketDayLow !== undefined ? quote.regularMarketDayLow : null,
        volume: quote.regularMarketVolume !== undefined ? quote.regularMarketVolume : null,
        marketCap: quote.marketCap !== undefined ? quote.marketCap : null,
        currency: quote.currency || 'USD'
      };
    } catch (error) {
      console.error(`Error fetching quote for ${symbol}:`, error);
      // Re-throw the error so it can be handled upstream
      throw new Error(`Failed to fetch data for symbol ${symbol}: ${error.message}`);
    }
  }

  async getHistoricalData(symbol, period = '1mo') {
    try {
      // Calculate period1 based on the period
      const period1 = this.getDateFromPeriod(period);
      
      // Use chart API with proper date parameters
      const now = new Date();
      const chart = await this.yahooFinance.chart(symbol, {
        period1: period1,
        period2: now,
        interval: '1d'
      });
      
      // Check if we got valid data
      if (!chart || !chart.quotes || chart.quotes.length === 0) {
        throw new Error(`No historical data found for symbol: ${symbol}`);
      }
      
      // Get currency from the chart metadata if available
      const currency = chart.meta?.currency || 'USD';
      
      // Extract historical data from chart
      const validHistory = chart.quotes.filter(day => 
        day && day.date && day.close !== undefined && day.close !== null
      );
      
      return validHistory.map(day => ({
        date: day.date,
        open: day.open !== undefined ? day.open : null,
        high: day.high !== undefined ? day.high : null,
        low: day.low !== undefined ? day.low : null,
        close: day.close,
        volume: day.volume !== undefined ? day.volume : null,
        currency: currency // Add currency to each data point
      }));
    } catch (error) {
      console.error(`Error fetching historical data for ${symbol}:`, error);
      // Re-throw the error so it can be handled upstream
      throw new Error(`Failed to fetch historical data for symbol ${symbol}: ${error.message}`);
    }
  }

  getDateFromPeriod(period) {
    const now = new Date();
    
    switch (period) {
      case '1d':
        return new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
      case '5d':
        return new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
      case '1mo':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      case '3mo':
        return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      case '6mo':
        return new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
      case '1y':
        return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      case '2y':
        return new Date(now.getTime() - 2 * 365 * 24 * 60 * 60 * 1000);
      case '5y':
        return new Date(now.getTime() - 5 * 365 * 24 * 60 * 60 * 1000);
      case '10y':
        return new Date(now.getTime() - 10 * 365 * 24 * 60 * 60 * 1000);
      case 'ytd':
        return new Date(now.getFullYear(), 0, 1);
      case 'max':
        return new Date(1970, 0, 1);
      default:
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // Default to 1 month
    }
  }

  async getMultipleQuotes(symbols) {
    try {
      const quotes = await this.yahooFinance.quote(symbols);
      // Handle both single quote and array of quotes
      const quotesArray = Array.isArray(quotes) ? quotes : [quotes];
      
      // Filter out invalid quotes
      const validQuotes = quotesArray.filter(quote => quote && (quote.symbol || quote.longName));
      
      return validQuotes.map(quote => ({
        symbol: quote.symbol || '',
        name: quote.longName || quote.shortName || quote.symbol || '',
        price: quote.regularMarketPrice !== undefined ? quote.regularMarketPrice : null,
        change: quote.regularMarketChange !== undefined ? quote.regularMarketChange : null,
        changePercent: quote.regularMarketChangePercent !== undefined ? quote.regularMarketChangePercent : null
      }));
    } catch (error) {
      console.error('Error fetching multiple quotes:', error);
      // Re-throw the error so it can be handled upstream
      throw new Error(`Failed to fetch multiple quotes: ${error.message}`);
    }
  }
}

module.exports = { DataManager };