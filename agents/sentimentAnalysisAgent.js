const { Agent } = require('./agent');

class SentimentAnalysisAgent extends Agent {
  constructor(id) {
    super(id, 'Sentiment Analysis Agent', 'Market Sentiment');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 2) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for sentiment analysis'
        };
      }

      // Validate that we have valid data
      const lastIndex = historicalData.length - 1;
      const previousDay = historicalData[lastIndex - 1];
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : historicalData[lastIndex].close;
      
      if (!previousDay || previousDay.close === undefined || previousDay.close === null) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Invalid historical data for sentiment analysis'
        };
      }

      // In a real implementation, we would connect to sentiment data sources
      // For this example, we'll simulate sentiment based on price action
      const priceChange = (currentPrice - previousDay.close) / previousDay.close;
      
      let sentiment = 'NEUTRAL';
      let confidence = 0.5;
      let reason = '';
      
      if (priceChange > 0.02) { // 2% positive move
        sentiment = 'BULLISH';
        confidence = Math.min(0.9, priceChange * 10);
        reason = 'Strong positive price movement suggests bullish sentiment';
      } else if (priceChange < -0.02) { // 2% negative move
        sentiment = 'BEARISH';
        confidence = Math.min(0.9, Math.abs(priceChange) * 10);
        reason = 'Strong negative price movement suggests bearish sentiment';
      } else {
        reason = 'Price movement within normal range, neutral sentiment';
      }
      
      // Determine action based on sentiment
      let action = 'HOLD';
      if (sentiment === 'BULLISH') {
        action = 'BUY';
      } else if (sentiment === 'BEARISH') {
        action = 'SELL';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        sentiment,
        priceChange: isNaN(priceChange) ? 0 : priceChange * 100 // percentage
      };
    } catch (error) {
      console.error('Error in SentimentAnalysisAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in sentiment analysis',
        error: error.message
      };
    }
  }
}

module.exports = { SentimentAnalysisAgent };