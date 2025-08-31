// Simple test to verify error handling
const yahooFinance = require('yahoo-finance2').default;
const { MultiAgentSystem } = require('./agents/multiAgentSystem');
const { DataManager } = require('./utils/dataManager');

async function testErrorHandling() {
  console.log('Testing Error Handling...');
  
  try {
    const dataManager = new DataManager(yahooFinance);
    
    // Test with a non-existent symbol
    const symbol = 'INVALIDXXX';
    console.log(`Fetching data for ${symbol}...`);
    
    try {
      const quote = await dataManager.getQuote(symbol);
      console.log('Quote result:', quote);
    } catch (error) {
      console.log('Expected error for quote:', error.message);
    }
    
    try {
      const histData = await dataManager.getHistoricalData(symbol, '1mo');
      console.log('Historical data result:', histData.length);
    } catch (error) {
      console.log('Expected error for historical data:', error.message);
    }
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testErrorHandling();