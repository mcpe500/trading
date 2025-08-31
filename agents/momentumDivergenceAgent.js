const { Agent } = require('./agent');

class MomentumDivergenceAgent extends Agent {
  constructor(id) {
    super(id, 'Momentum Divergence Agent', 'Divergence Analysis');
    this.rsiPeriod = 14;
    this.macdFastPeriod = 12;
    this.macdSlowPeriod = 26;
    this.macdSignalPeriod = 9;
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for divergence analysis'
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
          reason: 'Insufficient valid data for divergence analysis'
        };
      }

      // Extract prices
      const prices = validData.map(day => day.close);
      
      // Calculate RSI for divergence analysis
      const rsiValues = this.calculateRSISeries(prices, this.rsiPeriod);
      
      // Calculate MACD for divergence analysis
      const macdData = this.calculateMACD(prices, this.macdFastPeriod, this.macdSlowPeriod, this.macdSignalPeriod);
      
      // Look for divergences in the last 30 days
      const recentPrices = prices.slice(-30);
      const recentRSI = rsiValues.slice(-30);
      const recentMACD = macdData.macd.slice(-30);
      const recentSignal = macdData.signal.slice(-30);
      
      // Check for regular divergences (price makes new high/low but indicator doesn't)
      const rsiDivergence = this.checkRSIDivergence(recentPrices, recentRSI);
      const macdDivergence = this.checkMACDDivergence(recentPrices, recentMACD, recentSignal);
      
      // Determine action based on divergences
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'No significant divergences detected';
      
      // If we have bearish divergences, it's a SELL signal
      if (rsiDivergence.type === 'bearish' || macdDivergence.type === 'bearish') {
        action = 'SELL';
        confidence = Math.min(0.9, 0.7 + 
          (rsiDivergence.strength * 0.1) + 
          (macdDivergence.strength * 0.1));
        reason = 'Bearish divergence detected: ';
        const reasons = [];
        if (rsiDivergence.type === 'bearish') reasons.push(`RSI divergence (${rsiDivergence.description})`);
        if (macdDivergence.type === 'bearish') reasons.push(`MACD divergence (${macdDivergence.description})`);
        reason += reasons.join(', ');
      }
      // If we have bullish divergences, it's a BUY signal
      else if (rsiDivergence.type === 'bullish' || macdDivergence.type === 'bullish') {
        action = 'BUY';
        confidence = Math.min(0.9, 0.7 + 
          (rsiDivergence.strength * 0.1) + 
          (macdDivergence.strength * 0.1));
        reason = 'Bullish divergence detected: ';
        const reasons = [];
        if (rsiDivergence.type === 'bullish') reasons.push(`RSI divergence (${rsiDivergence.description})`);
        if (macdDivergence.type === 'bullish') reasons.push(`MACD divergence (${macdDivergence.description})`);
        reason += reasons.join(', ');
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        divergence: {
          rsi: rsiDivergence,
          macd: macdDivergence
        }
      };
    } catch (error) {
      console.error('Error in MomentumDivergenceAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in divergence analysis',
        error: error.message
      };
    }
  }

  calculateRSISeries(prices, period) {
    if (prices.length < period + 1) return Array(prices.length).fill(50);
    
    const rsiValues = Array(period).fill(50); // Fill initial values with 50
    
    for (let i = period; i < prices.length; i++) {
      const slice = prices.slice(i - period, i + 1);
      const rsi = this.calculateRSI(slice, period);
      rsiValues.push(rsi);
    }
    
    return rsiValues;
  }

  calculateRSI(prices, period) {
    if (prices.length < period + 1 || period <= 0) return 50;
    
    let gains = 0;
    let losses = 0;
    
    for (let i = 1; i <= period; i++) {
      if (i >= prices.length) continue;
      
      const current = prices[prices.length - i];
      const previous = prices[prices.length - i - 1];
      
      if (isNaN(current) || isNaN(previous)) continue;
      
      const difference = current - previous;
      if (difference >= 0) {
        gains += difference;
      } else {
        losses -= difference;
      }
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    if (avgLoss === 0) return 100;
    if (isNaN(avgGain) || isNaN(avgLoss)) return 50;
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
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
    
    const macdLine = emaFast.map((fast, i) => fast - emaSlow[i]);
    const signalLine = this.calculateEMA(macdLine, signalPeriod);
    const histogram = macdLine.map((macd, i) => macd - signalLine[i]);
    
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

  checkRSIDivergence(prices, rsiValues) {
    if (prices.length < 10 || rsiValues.length < 10) {
      return { type: 'none', strength: 0, description: 'Insufficient data' };
    }
    
    // Find recent highs and lows in price
    const priceHighs = this.findPeaks(prices);
    const priceLows = this.findTroughs(prices);
    
    // Find corresponding RSI values at those points
    const rsiAtHighs = priceHighs.map(high => ({
      index: high.index,
      price: high.value,
      rsi: rsiValues[high.index]
    }));
    
    const rsiAtLows = priceLows.map(low => ({
      index: low.index,
      price: low.value,
      rsi: rsiValues[low.index]
    }));
    
    // Check for bearish divergence (price makes higher high but RSI makes lower high)
    if (rsiAtHighs.length >= 2) {
      const lastHigh = rsiAtHighs[rsiAtHighs.length - 1];
      const prevHigh = rsiAtHighs[rsiAtHighs.length - 2];
      
      if (lastHigh.price > prevHigh.price && lastHigh.rsi < prevHigh.rsi) {
        const priceDiff = (lastHigh.price - prevHigh.price) / prevHigh.price;
        const rsiDiff = (prevHigh.rsi - lastHigh.rsi) / prevHigh.rsi;
        const strength = Math.min(1, (priceDiff + rsiDiff) / 2);
        
        return {
          type: 'bearish',
          strength: isNaN(strength) ? 0.5 : strength,
          description: 'Price higher high but RSI lower high'
        };
      }
    }
    
    // Check for bullish divergence (price makes lower low but RSI makes higher low)
    if (rsiAtLows.length >= 2) {
      const lastLow = rsiAtLows[rsiAtLows.length - 1];
      const prevLow = rsiAtLows[rsiAtLows.length - 2];
      
      if (lastLow.price < prevLow.price && lastLow.rsi > prevLow.rsi) {
        const priceDiff = (prevLow.price - lastLow.price) / prevLow.price;
        const rsiDiff = (lastLow.rsi - prevLow.rsi) / prevLow.rsi;
        const strength = Math.min(1, (priceDiff + rsiDiff) / 2);
        
        return {
          type: 'bullish',
          strength: isNaN(strength) ? 0.5 : strength,
          description: 'Price lower low but RSI higher low'
        };
      }
    }
    
    return { type: 'none', strength: 0, description: 'No divergence' };
  }

  checkMACDDivergence(prices, macdValues, signalValues) {
    if (prices.length < 10 || macdValues.length < 10 || signalValues.length < 10) {
      return { type: 'none', strength: 0, description: 'Insufficient data' };
    }
    
    // Find recent highs and lows in price
    const priceHighs = this.findPeaks(prices);
    const priceLows = this.findTroughs(prices);
    
    // Check for bearish divergence (price makes higher high but MACD makes lower high)
    if (priceHighs.length >= 2) {
      const lastHighIndex = priceHighs[priceHighs.length - 1].index;
      const prevHighIndex = priceHighs[priceHighs.length - 2].index;
      
      const lastPrice = priceHighs[priceHighs.length - 1].value;
      const prevPrice = priceHighs[priceHighs.length - 2].value;
      
      const lastMACD = macdValues[lastHighIndex];
      const prevMACD = macdValues[prevHighIndex];
      
      if (lastPrice > prevPrice && lastMACD < prevMACD) {
        const priceDiff = (lastPrice - prevPrice) / prevPrice;
        const macdDiff = (prevMACD - lastMACD) / Math.abs(prevMACD);
        const strength = Math.min(1, (priceDiff + macdDiff) / 2);
        
        return {
          type: 'bearish',
          strength: isNaN(strength) ? 0.5 : strength,
          description: 'Price higher high but MACD lower high'
        };
      }
    }
    
    // Check for bullish divergence (price makes lower low but MACD makes higher low)
    if (priceLows.length >= 2) {
      const lastLowIndex = priceLows[priceLows.length - 1].index;
      const prevLowIndex = priceLows[priceLows.length - 2].index;
      
      const lastPrice = priceLows[priceLows.length - 1].value;
      const prevPrice = priceLows[priceLows.length - 2].value;
      
      const lastMACD = macdValues[lastLowIndex];
      const prevMACD = macdValues[prevLowIndex];
      
      if (lastPrice < prevPrice && lastMACD > prevMACD) {
        const priceDiff = (prevPrice - lastPrice) / prevPrice;
        const macdDiff = (lastMACD - prevMACD) / Math.abs(prevMACD);
        const strength = Math.min(1, (priceDiff + macdDiff) / 2);
        
        return {
          type: 'bullish',
          strength: isNaN(strength) ? 0.5 : strength,
          description: 'Price lower low but MACD higher low'
        };
      }
    }
    
    return { type: 'none', strength: 0, description: 'No divergence' };
  }

  findPeaks(data) {
    const peaks = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] > data[i-1] && data[i] > data[i+1]) {
        peaks.push({ index: i, value: data[i] });
      }
    }
    return peaks;
  }

  findTroughs(data) {
    const troughs = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] < data[i-1] && data[i] < data[i+1]) {
        troughs.push({ index: i, value: data[i] });
      }
    }
    return troughs;
  }
}

module.exports = { MomentumDivergenceAgent };