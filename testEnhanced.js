// Test the enhanced multi-agent system
const yahooFinance = require('yahoo-finance2').default;
const { MultiAgentSystem } = require('./agents/multiAgentSystem');
const { DataManager } = require('./utils/dataManager');

async function testEnhancedSystem() {
  console.log('Testing Enhanced Multi-Agent System...');
  
  try {
    const dataManager = new DataManager(yahooFinance);
    const multiAgentSystem = new MultiAgentSystem();
    
    // Test with a known symbol
    const symbol = 'AAPL';
    console.log(`Fetching data for ${symbol}...`);
    
    const histData = await dataManager.getHistoricalData(symbol, '3mo');
    const quote = await dataManager.getQuote(symbol);
    
    console.log(`Historical data points: ${histData.length}`);
    console.log(`Current price: ${quote.price}`);
    
    if (histData.length > 0 && quote.price !== null) {
      console.log('Making decision with enhanced system...');
      const decision = await multiAgentSystem.makeDecision(symbol, histData, quote);
      console.log('Final Decision:', decision.action, `Confidence: ${(decision.confidence * 100).toFixed(1)}%`);
      console.log('Reason:', decision.reason);
      
      if (decision.agentMetrics) {
        console.log('\nAgent Metrics:');
        Object.keys(decision.agentMetrics).forEach(agentName => {
          const metrics = decision.agentMetrics[agentName];
          const buyPct = metrics.count > 0 ? (metrics.buy / metrics.count * 100).toFixed(1) : '0.0';
          const avgConf = metrics.count > 0 ? (metrics.totalConfidence / metrics.count).toFixed(2) : '0.00';
          console.log(`  ${agentName}: ${metrics.count} decisions, ${buyPct}% buy, avg confidence ${avgConf}`);
        });
      }
    } else {
      console.log('Insufficient data for decision making');
    }
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testEnhancedSystem();