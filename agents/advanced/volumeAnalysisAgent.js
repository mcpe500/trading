const { Agent } = require('../agent');

class VolumeAnalysisAgent extends Agent {
  constructor(id) {
    super(id, 'Volume Analysis Agent', 'Volume Analysis');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 5) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for volume analysis'
        };
      }

      // Validate that we have valid data with volume
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null && day.volume !== undefined && day.volume !== null
      );
      
      if (validData.length < 5) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid data with volume'
        };
      }

      // Calculate volume indicators
      const volumes = validData.map(day => day.volume);
      const prices = validData.map(day => day.close);
      
      // Calculate average volume
      const avgVolume = volumes.reduce((sum, vol) => sum + vol, 0) / volumes.length;
      
      // Calculate current volume ratio
      const currentVolume = volumes[volumes.length - 1];
      const volumeRatio = avgVolume > 0 ? currentVolume / avgVolume : 1;
      
      // Calculate volume-weighted price
      const vwPrice = this.calculateVWAP(validData);
      
      // Calculate current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Calculate price vs VWAP
      const priceToVWAP = vwPrice > 0 ? currentPrice / vwPrice : 1;
      
      // Calculate volume trend
      const volumeTrend = this.calculateVolumeTrend(volumes);
      
      // Decision logic based on volume indicators
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // High volume breakouts
      if (volumeRatio > 2.0 && priceToVWAP > 1.01) {
        action = 'BUY';
        confidence = Math.min(0.9, volumeRatio / 3);
        reason = 'High volume breakout above VWAP';
      } else if (volumeRatio > 2.0 && priceToVWAP < 0.99) {
        action = 'SELL';
        confidence = Math.min(0.9, volumeRatio / 3);
        reason = 'High volume breakdown below VWAP';
      } 
      // Volume confirmation of trend
      else if (volumeTrend > 0.1 && priceToVWAP > 1.005) {
        action = 'BUY';
        confidence = Math.min(0.8, 0.5 + volumeTrend);
        reason = 'Volume confirming upward trend';
      } else if (volumeTrend < -0.1 && priceToVWAP < 0.995) {
        action = 'SELL';
        confidence = Math.min(0.8, 0.5 - volumeTrend);
        reason = 'Volume confirming downward trend';
      } 
      // Volume divergence
      else if (volumeTrend > 0.1 && priceToVWAP < 0.995) {
        action = 'BUY';
        confidence = 0.7;
        reason = 'Volume increasing while price declining - potential accumulation';
      } else if (volumeTrend < -0.1 && priceToVWAP > 1.005) {
        action = 'SELL';
        confidence = 0.7;
        reason = 'Volume decreasing while price rising - potential distribution';
      } else {
        reason = 'No significant volume signals detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        indicators: {
          avgVolume: isNaN(avgVolume) ? 0 : avgVolume,
          currentVolume: isNaN(currentVolume) ? 0 : currentVolume,
          volumeRatio: isNaN(volumeRatio) ? 1 : volumeRatio,
          vwPrice: isNaN(vwPrice) ? currentPrice : vwPrice,
          priceToVWAP: isNaN(priceToVWAP) ? 1 : priceToVWAP,
          volumeTrend: isNaN(volumeTrend) ? 0 : volumeTrend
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

  calculateVWAP(data) {
    if (!data || data.length === 0) return 0;
    
    let totalValue = 0;
    let totalVolume = 0;
    
    for (let i = Math.max(0, data.length - 20); i < data.length; i++) {
      const day = data[i];
      if (day && day.close !== undefined && day.volume !== undefined && day.high !== undefined && day.low !== undefined) {
        // Typical price = (H+L+C)/3
        const typicalPrice = (day.high + day.low + day.close) / 3;
        totalValue += typicalPrice * day.volume;
        totalVolume += day.volume;
      }
    }
    
    return totalVolume > 0 ? totalValue / totalVolume : 0;
  }

  calculateVolumeTrend(volumes) {
    if (!volumes || volumes.length < 3) return 0;
    
    // Calculate slope of volume over last 5 periods
    const recentVolumes = volumes.slice(-5);
    const n = recentVolumes.length;
    
    // Simple linear regression slope
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += recentVolumes[i];
      sumXY += i * recentVolumes[i];
      sumXX += i * i;
    }
    
    // Avoid division by zero
    const denominator = (n * sumXX - sumX * sumX);
    if (denominator === 0) return 0;
    
    const slope = (n * sumXY - sumX * sumY) / denominator;
    
    // Normalize by average volume
    const avgVolume = sumY / n;
    
    return avgVolume > 0 ? slope / avgVolume : 0;
  }
}

module.exports = { VolumeAnalysisAgent };