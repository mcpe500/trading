const { Agent } = require('./agent');

class VolumeAnalysisAgent extends Agent {
  constructor(id) {
    super(id, 'Volume Analysis Agent', 'Volume Patterns');
    this.volumeThreshold = 1.5; // 50% above average volume
    this.obvPeriod = 14; // On-Balance Volume period
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for volume analysis'
        };
      }

      // Validate that we have valid volume data
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null && 
        day.volume !== undefined && day.volume !== null
      );
      
      if (validData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient valid data with volume for analysis'
        };
      }

      // Extract volumes and prices
      const volumes = validData.map(day => day.volume);
      const prices = validData.map(day => day.close);
      
      // Calculate average volume
      const avgVolume = this.calculateAverage(volumes);
      
      // Current volume and price
      const currentVolume = volumes[volumes.length - 1];
      const currentPrice = prices[prices.length - 1];
      const previousPrice = prices.length > 1 ? prices[prices.length - 2] : currentPrice;
      
      // Calculate On-Balance Volume (OBV)
      const obv = this.calculateOBV(validData);
      const obvTrend = this.calculateTrend(obv.slice(-this.obvPeriod));
      
      // Calculate Volume Weighted Average Price (VWAP)
      const vwap = this.calculateVWAP(validData);
      
      // Determine action based on volume analysis
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Neutral volume outlook';
      
      // Check for unusual volume
      if (currentVolume > avgVolume * this.volumeThreshold) {
        const volumeRatio = currentVolume / avgVolume;
        
        // High volume with price increase (bullish)
        if (currentPrice > previousPrice) {
          action = 'BUY';
          confidence = Math.min(0.85, 0.6 + (volumeRatio - this.volumeThreshold) * 0.1);
          reason = `High volume (${volumeRatio.toFixed(1)}x average) with price increase - bullish confirmation`;
        }
        // High volume with price decrease (bearish)
        else if (currentPrice < previousPrice) {
          action = 'SELL';
          confidence = Math.min(0.85, 0.6 + (volumeRatio - this.volumeThreshold) * 0.1);
          reason = `High volume (${volumeRatio.toFixed(1)}x average) with price decrease - bearish confirmation`;
        }
        // High volume with no price change (accumulation/distribution)
        else {
          // Check OBV trend for confirmation
          if (obvTrend > 0) {
            action = 'BUY';
            confidence = Math.min(0.75, 0.5 + obvTrend * 0.1);
            reason = `High volume with positive OBV trend - accumulation phase`;
          } else if (obvTrend < 0) {
            action = 'SELL';
            confidence = Math.min(0.75, 0.5 + Math.abs(obvTrend) * 0.1);
            reason = `High volume with negative OBV trend - distribution phase`;
          }
        }
      }
      // Check for low volume (less than 50% of average)
      else if (currentVolume < avgVolume * 0.5) {
        // Low volume often indicates consolidation
        action = 'HOLD';
        confidence = 0.6;
        reason = 'Low volume - potential consolidation phase';
      }
      // Normal volume with strong OBV trend
      else {
        if (obvTrend > 0.02) { // Strong positive OBV trend
          action = 'BUY';
          confidence = Math.min(0.8, 0.6 + obvTrend * 5);
          reason = `Positive OBV trend - buying pressure`;
        } else if (obvTrend < -0.02) { // Strong negative OBV trend
          action = 'SELL';
          confidence = Math.min(0.8, 0.6 + Math.abs(obvTrend) * 5);
          reason = `Negative OBV trend - selling pressure`;
        }
      }
      
      // Compare price to VWAP
      if (vwap > 0) {
        const priceToVWAP = (currentPrice - vwap) / vwap;
        
        // Price significantly above VWAP (overbought)
        if (priceToVWAP > 0.02) { // 2% above VWAP
          if (action === 'BUY') {
            // Contrarian signal - might be overbought
            action = 'SELL';
            confidence = Math.min(0.85, confidence + 0.1);
            reason += `. Price significantly above VWAP - potential reversal`;
          }
        }
        // Price significantly below VWAP (oversold)
        else if (priceToVWAP < -0.02) { // 2% below VWAP
          if (action === 'SELL') {
            // Contrarian signal - might be oversold
            action = 'BUY';
            confidence = Math.min(0.85, confidence + 0.1);
            reason += `. Price significantly below VWAP - potential reversal`;
          }
        }
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        volume: {
          current: isNaN(currentVolume) ? 0 : currentVolume,
          average: isNaN(avgVolume) ? 0 : avgVolume,
          ratio: isNaN(currentVolume / avgVolume) ? 0 : currentVolume / avgVolume,
          obv: isNaN(obv[obv.length - 1]) ? 0 : obv[obv.length - 1],
          obvTrend: isNaN(obvTrend) ? 0 : obvTrend,
          vwap: isNaN(vwap) ? 0 : vwap,
          priceToVWAP: isNaN((currentPrice - vwap) / vwap) ? 0 : (currentPrice - vwap) / vwap
        }
      };
    } catch (error) {
      console.error('Error in VolumeAnalysisAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in volume analysis',
        error: error.message
      };
    }
  }

  calculateAverage(values) {
    if (values.length === 0) return 0;
    
    const sum = values.reduce((acc, val) => acc + (isNaN(val) ? 0 : val), 0);
    return sum / values.length;
  }

  calculateOBV(data) {
    if (data.length === 0) return [0];
    
    const obv = [0]; // Start with 0
    
    for (let i = 1; i < data.length; i++) {
      const current = data[i];
      const previous = data[i-1];
      
      if (current.close > previous.close) {
        // Positive day - add volume
        obv.push(obv[i-1] + current.volume);
      } else if (current.close < previous.close) {
        // Negative day - subtract volume
        obv.push(obv[i-1] - current.volume);
      } else {
        // No change - OBV unchanged
        obv.push(obv[i-1]);
      }
    }
    
    return obv;
  }

  calculateVWAP(data) {
    if (data.length === 0) return 0;
    
    let totalVolume = 0;
    let totalValue = 0;
    
    for (let i = Math.max(0, data.length - 20); i < data.length; i++) { // Last 20 periods
      const day = data[i];
      if (day.volume && day.close && day.high && day.low) {
        // Typical price = (High + Low + Close) / 3
        const typicalPrice = (day.high + day.low + day.close) / 3;
        totalVolume += day.volume;
        totalValue += typicalPrice * day.volume;
      }
    }
    
    return totalVolume > 0 ? totalValue / totalVolume : 0;
  }

  calculateTrend(values) {
    if (values.length < 2) return 0;
    
    // Simple linear regression slope
    const n = values.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    
    for (let i = 0; i < n; i++) {
      const x = i;
      const y = isNaN(values[i]) ? 0 : values[i];
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    }
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    return slope;
  }
}

module.exports = { VolumeAnalysisAgent };