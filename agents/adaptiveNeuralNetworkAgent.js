const { Agent } = require('./agent');
const { AdaptiveNeuralNetwork } = require('../models/adaptiveNeuralNetwork');

class AdaptiveNeuralNetworkAgent extends Agent {
  constructor(id) {
    super(id, 'Adaptive Neural Network Agent', 'Machine Learning');
    
    try {
      // Initialize neural network (input: 25 features, hidden: 32, output: 3 actions)
      this.neuralNetwork = new AdaptiveNeuralNetwork(25, 32, 3);
      
      // Track if the model has been trained
      this.isTrained = false;
    } catch (error) {
      console.warn('Failed to initialize neural network, using fallback:', error);
      this.neuralNetwork = null;
    }
  }

  async makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!this.neuralNetwork) {
        // Fallback if neural network is not available
        return this.simpleDecision(historicalData, currentQuote);
      }
      
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for neural network'
        };
      }

      // Train the model if not already trained or periodically
      if (!this.isTrained || Math.random() < 0.1) { // 10% chance to retrain
        try {
          await this.neuralNetwork.train(historicalData, 5);
          this.isTrained = true;
        } catch (trainError) {
          console.error('Error training neural network:', trainError);
          // Fall back to simple decision if training fails
          return this.simpleDecision(historicalData, currentQuote);
        }
      }

      // Prepare input data for prediction
      const inputData = this.prepareInputData(historicalData);
      
      // Make prediction
      const prediction = await this.neuralNetwork.predict(inputData);
      
      // Interpret prediction
      const [buyProb, sellProb, holdProb] = prediction;
      
      let action = 'HOLD';
      let confidence = holdProb;
      
      if (buyProb > sellProb && buyProb > holdProb) {
        action = 'BUY';
        confidence = buyProb;
      } else if (sellProb > buyProb && sellProb > holdProb) {
        action = 'SELL';
        confidence = sellProb;
      }
      
      return {
        agent: this.name,
        action,
        confidence,
        reason: 'Neural network prediction',
        probabilities: {
          buy: buyProb,
          sell: sellProb,
          hold: holdProb
        }
      };
    } catch (error) {
      console.error('Error in AdaptiveNeuralNetworkAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in neural network analysis',
        error: error.message
      };
    }
  }

  prepareInputData(historicalData) {
    // Prepare the last 5 days of data as input features
    const features = [];
    const lastIndex = historicalData.length - 1;
    
    for (let i = 4; i >= 0; i--) {
      const index = Math.max(0, lastIndex - i);
      const day = historicalData[index];
      
      // Add validation for day data
      if (day) {
        features.push(
          day.open !== null && day.open !== undefined ? day.open : 0,
          day.high !== null && day.high !== undefined ? day.high : 0,
          day.low !== null && day.low !== undefined ? day.low : 0,
          day.close !== null && day.close !== undefined ? day.close : 0,
          day.volume !== null && day.volume !== undefined ? day.volume : 0
        );
      } else {
        // Fill with zeros if no data
        features.push(0, 0, 0, 0, 0);
      }
    }
    
    return features;
  }

  simpleDecision(historicalData, currentQuote) {
    // Simple fallback decision logic
    if (!historicalData || historicalData.length < 2) {
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.5, 
        reason: 'Fallback decision: Insufficient data' 
      };
    }
    
    // Check if we have currentQuote and price
    if (!currentQuote || currentQuote.price === undefined) {
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.5, 
        reason: 'Fallback decision: Missing current quote data' 
      };
    }
    
    const currentPrice = currentQuote.price;
    const previousPrice = historicalData[historicalData.length - 2].close;
    
    // Check if previousPrice is valid
    if (previousPrice === undefined || previousPrice === null) {
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.5, 
        reason: 'Fallback decision: Invalid historical data' 
      };
    }
    
    // Avoid division by zero
    if (previousPrice === 0) {
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.5, 
        reason: 'Fallback decision: Zero price value' 
      };
    }
    
    const priceChange = (currentPrice - previousPrice) / previousPrice;
    
    if (priceChange > 0.01) { // 1% increase
      return { 
        agent: this.name,
        action: 'BUY', 
        confidence: 0.7, 
        reason: 'Fallback: Positive momentum detected'
      };
    } else if (priceChange < -0.01) { // 1% decrease
      return { 
        agent: this.name,
        action: 'SELL', 
        confidence: 0.7, 
        reason: 'Fallback: Negative momentum detected'
      };
    } else {
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.6, 
        reason: 'Fallback: Neutral momentum'
      };
    }
  }
}

module.exports = { AdaptiveNeuralNetworkAgent };