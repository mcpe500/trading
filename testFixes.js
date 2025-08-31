// Simple test to verify our fixes
const yahooFinance = require('yahoo-finance2').default;
const { DataManager } = require('./utils/dataManager');

async function testFixes() {
  console.log('Testing Fixes...');
  
  try {
    const dataManager = new DataManager(yahooFinance);
    
    // Test with a valid symbol
    const symbol = 'AAPL';
    console.log(`Fetching data for ${symbol}...`);
    
    try {
      const quote = await dataManager.getQuote(symbol);
      console.log('Quote result:', {
        symbol: quote.symbol,
        name: quote.name,
        price: quote.price
      });
    } catch (error) {
      console.log('Error for quote:', error.message);
    }
    
    try {
      const histData = await dataManager.getHistoricalData(symbol, '1mo');
      console.log('Historical data result:', histData.length, 'data points');
      if (histData.length > 0) {
        console.log('Sample data point:', histData[0]);
      }
    } catch (error) {
      console.log('Error for historical data:', error.message);
    }
    
    // Test with an invalid symbol
    const invalidSymbol = 'INVALIDXXX';
    console.log(`\nFetching data for ${invalidSymbol}...`);
    
    try {
      const invalidQuote = await dataManager.getQuote(invalidSymbol);
      console.log('Invalid quote result:', invalidQuote);
    } catch (error) {
      console.log('Expected error for invalid quote:', error.message);
    }
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testFixes();