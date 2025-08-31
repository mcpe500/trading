// Simple test to verify the multi-agent system is working
const yahooFinance = require('yahoo-finance2').default;
const { MultiAgentSystem } = require('./agents/multiAgentSystem');
const { DataManager } = require('./utils/dataManager');

async function testSystem() {
  console.log('Testing Multi-Agent Trading System...');
  
  try {
    const dataManager = new DataManager(yahooFinance);
    const multiAgentSystem = new MultiAgentSystem();
    
    // Test with a known symbol
    const symbol = 'AAPL';
    console.log(`Fetching data for ${symbol}...`);
    
    const histData = await dataManager.getHistoricalData(symbol, '1mo');
    const quote = await dataManager.getQuote(symbol);
    
    console.log(`Historical data points: ${histData.length}`);
    console.log(`Current price: ${quote.price}`);
    
    if (histData.length > 0 && quote.price !== null) {
      console.log('Making decision...');
      const decision = await multiAgentSystem.makeDecision(symbol, histData, quote);
      console.log('Decision:', JSON.stringify(decision, null, 2));
    } else {
      console.log('Insufficient data for decision making');
    }
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testSystem();