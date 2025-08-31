const { Agent } = require('./agent');

class MACDAgent extends Agent {
  constructor(id) {
    super(id, 'MACD Agent', 'Moving Average Convergence Divergence');
    this.fastPeriod = 12;
    this.slowPeriod = 26;
    this.signalPeriod = 9;
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for MACD analysis'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient valid data for MACD analysis'
        };
      }

      // Extract prices
      const prices = validData.map(day => day.close);
      
      // Calculate MACD
      const macdData = this.calculateMACD(prices, this.fastPeriod, this.slowPeriod, this.signalPeriod);
      
      // Current values
      const currentMACD = macdData.macd[macdData.macd.length - 1];
      const previousMACD = macdData.macd.length > 1 ? macdData.macd[macdData.macd.length - 2] : currentMACD;
      const currentSignal = macdData.signal[macdData.signal.length - 1];
      const previousSignal = macdData.signal.length > 1 ? macdData.signal[macdData.signal.length - 2] : currentSignal;
      const currentHistogram = macdData.histogram[macdData.histogram.length - 1];
      const previousHistogram = macdData.histogram.length > 1 ? macdData.histogram[macdData.histogram.length - 2] : currentHistogram;
      
      // Determine action based on MACD signals
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Neutral MACD outlook';
      
      // Check for MACD line crossing signal line
      const crossAbove = previousMACD <= previousSignal && currentMACD > currentSignal;
      const crossBelow = previousMACD >= previousSignal && currentMACD < currentSignal;
      
      if (crossAbove) {
        action = 'BUY';
        confidence = 0.8;
        reason = 'MACD line crossed above signal line - bullish signal';
        
        // Adjust confidence based on histogram
        if (currentHistogram > 0 && currentHistogram > previousHistogram) {
          confidence = Math.min(0.9, confidence + 0.1);
          reason += ' with positive and increasing histogram';
        } else if (currentHistogram < 0) {
          confidence = Math.max(0.6, confidence - 0.1);
          reason += ' but histogram still negative';
        }
      } else if (crossBelow) {
        action = 'SELL';
        confidence = 0.8;
        reason = 'MACD line crossed below signal line - bearish signal';
        
        // Adjust confidence based on histogram
        if (currentHistogram < 0 && currentHistogram < previousHistogram) {
          confidence = Math.min(0.9, confidence + 0.1);
          reason += ' with negative and decreasing histogram';
        } else if (currentHistogram > 0) {
          confidence = Math.max(0.6, confidence - 0.1);
          reason += ' but histogram still positive';
        }
      }
      // Check for histogram reversal
      else if (currentHistogram > previousHistogram && previousHistogram < 0) {
        action = 'BUY';
        confidence = 0.7;
        reason = 'Histogram turning positive - bullish momentum';
      } else if (currentHistogram < previousHistogram && previousHistogram > 0) {
        action = 'SELL';
        confidence = 0.7;
        reason = 'Histogram turning negative - bearish momentum';
      }
      // Check for MACD divergence from zero line
      else if (currentMACD > 0 && previousMACD <= 0) {
        action = 'BUY';
        confidence = 0.75;
        reason = 'MACD crossed above zero line - bullish trend';
      } else if (currentMACD < 0 && previousMACD >= 0) {
        action = 'SELL';
        confidence = 0.75;
        reason = 'MACD crossed below zero line - bearish trend';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        macd: {
          macd: isNaN(currentMACD) ? 0 : currentMACD,
          signal: isNaN(currentSignal) ? 0 : currentSignal,
          histogram: isNaN(currentHistogram) ? 0 : currentHistogram,
          previous: {
            macd: isNaN(previousMACD) ? 0 : previousMACD,
            signal: isNaN(previousSignal) ? 0 : previousSignal,
            histogram: isNaN(previousHistogram) ? 0 : previousHistogram
          }
        }
      };
    } catch (error) {
      console.error('Error in MACDAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in MACD analysis',
        error: error.message
      };
    }
  }

  calculateMACD(prices, fastPeriod, slowPeriod, signalPeriod) {
    if (prices.length < slowPeriod + signalPeriod) {
      return {
        macd: Array(prices.length).fill(0),
        signal: Array(prices.length).fill(0),
        histogram: Array(prices.length).fill(0)
      };
    }
    
    const emaFast = this.calculateEMA(prices, fastPeriod);
    const emaSlow = this.calculateEMA(prices, slowPeriod);
    
    const macdLine = emaFast.map((fast, i) => {
      const slow = emaSlow[i];
      return isNaN(fast) || isNaN(slow) ? 0 : fast - slow;
    });
    
    const signalLine = this.calculateEMA(macdLine, signalPeriod);
    const histogram = macdLine.map((macd, i) => {
      const signal = signalLine[i];
      return isNaN(macd) || isNaN(signal) ? 0 : macd - signal;
    });
    
    return {
      macd: macdLine,
      signal: signalLine,
      histogram: histogram
    };
  }

  calculateEMA(prices, period) {
    if (prices.length < period) return Array(prices.length).fill(0);
    
    const k = 2 / (period + 1);
    const ema = [prices[0]]; // First EMA value is the first price
    
    for (let i = 1; i < prices.length; i++) {
      const value = prices[i];
      const prevEMA = ema[i - 1];
      const currentEMA = (value * k) + (prevEMA * (1 - k));
      ema.push(isNaN(currentEMA) ? 0 : currentEMA);
    }
    
    return ema;
  }
}

module.exports = { MACDAgent };