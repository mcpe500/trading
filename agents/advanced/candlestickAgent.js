const { Agent } = require('../agent');

class CandlestickAgent extends Agent {
  constructor(id) {
    super(id, 'Candlestick Pattern Agent', 'Candlestick Pattern Recognition');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for candlestick pattern analysis (need at least 10 periods)'
        };
      }

      // Validate that we have valid OHLC data
      const validData = historicalData.filter(day => 
        day && day.open !== undefined && day.open !== null &&
        day.high !== undefined && day.high !== null &&
        day.low !== undefined && day.low !== null &&
        day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid OHLC data for candlestick analysis'
        };
      }

      // Identify candlestick patterns
      const patterns = this.identifyPatterns(validData);
      
      // Get current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : validData[validData.length - 1].close;
      
      // Decision logic based on candlestick patterns
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      if (patterns.length > 0) {
        // Find the most significant pattern
        const strongestPattern = patterns.reduce((prev, current) => 
          (prev.strength > current.strength) ? prev : current
        );
        
        // Determine action based on pattern type
        if (strongestPattern.bullish) {
          action = 'BUY';
          confidence = Math.min(0.85, 0.5 + (strongestPattern.strength / 2));
          reason = `Bullish candlestick pattern detected: ${strongestPattern.name}`;
        } else if (strongestPattern.bearish) {
          action = 'SELL';
          confidence = Math.min(0.85, 0.5 + (strongestPattern.strength / 2));
          reason = `Bearish candlestick pattern detected: ${strongestPattern.name}`;
        } else {
          reason = `Candlestick pattern detected: ${strongestPattern.name} (neutral)`;
        }
      } else {
        reason = 'No significant candlestick patterns detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        indicators: {
          patterns: patterns,
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice
        }
      };
    } catch (error) {
      console.error('Error in CandlestickAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in candlestick pattern analysis',
        error: error.message
      };
    }
  }

  identifyPatterns(data) {
    if (!data || data.length < 3) return [];
    
    const patterns = [];
    
    // Check for the last few candles for patterns
    const endIndex = data.length - 1;
    const startIndex = Math.max(0, endIndex - 5); // Check last 5 candles
    
    for (let i = startIndex; i <= endIndex; i++) {
      const current = data[i];
      const previous = i > 0 ? data[i - 1] : null;
      const previous2 = i > 1 ? data[i - 2] : null;
      
      // Single candle patterns
      const hammer = this.isHammer(current);
      if (hammer) {
        patterns.push({
          name: 'Hammer',
          bullish: true,
          strength: hammer.strength,
          index: i
        });
      }
      
      const shootingStar = this.isShootingStar(current);
      if (shootingStar) {
        patterns.push({
          name: 'Shooting Star',
          bearish: true,
          strength: shootingStar.strength,
          index: i
        });
      }
      
      const engulfing = this.isEngulfing(current, previous);
      if (engulfing) {
        patterns.push({
          name: engulfing.bullish ? 'Bullish Engulfing' : 'Bearish Engulfing',
          bullish: engulfing.bullish,
          bearish: !engulfing.bullish,
          strength: engulfing.strength,
          index: i
        });
      }
      
      const doji = this.isDoji(current);
      if (doji) {
        patterns.push({
          name: 'Doji',
          bullish: false,
          bearish: false,
          strength: doji.strength,
          index: i
        });
      }
      
      // Two candle patterns
      if (previous) {
        const piercing = this.isPiercingLine(current, previous);
        if (piercing) {
          patterns.push({
            name: 'Piercing Line',
            bullish: true,
            strength: piercing.strength,
            index: i
          });
        }
        
        const darkCloud = this.isDarkCloudCover(current, previous);
        if (darkCloud) {
          patterns.push({
            name: 'Dark Cloud Cover',
            bearish: true,
            strength: darkCloud.strength,
            index: i
          });
        }
      }
      
      // Three candle patterns
      if (previous && previous2) {
        const morningStar = this.isMorningStar(current, previous, previous2);
        if (morningStar) {
          patterns.push({
            name: 'Morning Star',
            bullish: true,
            strength: morningStar.strength,
            index: i
          });
        }
        
        const eveningStar = this.isEveningStar(current, previous, previous2);
        if (eveningStar) {
          patterns.push({
            name: 'Evening Star',
            bearish: true,
            strength: eveningStar.strength,
            index: i
          });
        }
        
        const threeWhite = this.isThreeWhiteSoldiers(current, previous, previous2);
        if (threeWhite) {
          patterns.push({
            name: 'Three White Soldiers',
            bullish: true,
            strength: threeWhite.strength,
            index: i
          });
        }
        
        const threeBlack = this.isThreeBlackCrows(current, previous, previous2);
        if (threeBlack) {
          patterns.push({
            name: 'Three Black Crows',
            bearish: true,
            strength: threeBlack.strength,
            index: i
          });
        }
      }
    }
    
    return patterns;
  }

  // Single candle patterns
  isHammer(candle) {
    const body = Math.abs(candle.close - candle.open);
    const lowerWick = candle.open < candle.close ? 
      candle.open - candle.low : candle.close - candle.low;
    const upperWick = candle.open < candle.close ? 
      candle.high - candle.close : candle.high - candle.open;
    
    // Hammer has a small body and long lower wick
    if (body > 0 && lowerWick > body * 2 && upperWick < body * 0.5) {
      return {
        strength: Math.min(1.0, lowerWick / body * 0.3)
      };
    }
    
    return null;
  }

  isShootingStar(candle) {
    const body = Math.abs(candle.close - candle.open);
    const lowerWick = candle.open < candle.close ? 
      candle.open - candle.low : candle.close - candle.low;
    const upperWick = candle.open < candle.close ? 
      candle.high - candle.close : candle.high - candle.open;
    
    // Shooting star has a small body and long upper wick
    if (body > 0 && upperWick > body * 2 && lowerWick < body * 0.5) {
      return {
        strength: Math.min(1.0, upperWick / body * 0.3)
      };
    }
    
    return null;
  }

  isEngulfing(current, previous) {
    if (!previous) return null;
    
    const currentBody = Math.abs(current.close - current.open);
    const previousBody = Math.abs(previous.close - previous.open);
    
    // Bullish engulfing: current candle opens lower and closes higher than previous
    if (current.open < previous.open && current.open < previous.close &&
        current.close > previous.open && current.close > previous.close &&
        currentBody > previousBody) {
      return {
        bullish: true,
        strength: Math.min(1.0, currentBody / previousBody * 0.3)
      };
    }
    
    // Bearish engulfing: current candle opens higher and closes lower than previous
    if (current.open > previous.open && current.open > previous.close &&
        current.close < previous.open && current.close < previous.close &&
        currentBody > previousBody) {
      return {
        bullish: false,
        strength: Math.min(1.0, currentBody / previousBody * 0.3)
      };
    }
    
    return null;
  }

  isDoji(candle) {
    const body = Math.abs(candle.close - candle.open);
    const range = candle.high - candle.low;
    
    // Doji has a very small body relative to its range
    if (range > 0 && body / range < 0.1) {
      return {
        strength: 0.5 // Neutral pattern
      };
    }
    
    return null;
  }

  // Two candle patterns
  isPiercingLine(current, previous) {
    if (!previous) return null;
    
    // Previous candle is bearish, current candle is bullish
    if (previous.close < previous.open && current.close > current.open) {
      // Current opens below previous low and closes above midpoint of previous body
      const previousBodyMid = (previous.open + previous.close) / 2;
      if (current.open < previous.low && current.close > previousBodyMid) {
        return {
          strength: 0.7
        };
      }
    }
    
    return null;
  }

  isDarkCloudCover(current, previous) {
    if (!previous) return null;
    
    // Previous candle is bullish, current candle is bearish
    if (previous.close > previous.open && current.close < current.open) {
      // Current opens above previous high and closes below midpoint of previous body
      const previousBodyMid = (previous.open + previous.close) / 2;
      if (current.open > previous.high && current.close < previousBodyMid) {
        return {
          strength: 0.7
        };
      }
    }
    
    return null;
  }

  // Three candle patterns
  isMorningStar(current, previous, previous2) {
    if (!previous || !previous2) return null;
    
    // First candle is bearish, second is small, third is bullish
    if (previous2.close < previous2.open && 
        Math.abs(previous.close - previous.open) < (previous.high - previous.low) * 0.3 &&
        current.close > current.open) {
      // Third closes above midpoint of first candle
      const firstBodyMid = (previous2.open + previous2.close) / 2;
      if (current.close > firstBodyMid) {
        return {
          strength: 0.8
        };
      }
    }
    
    return null;
  }

  isEveningStar(current, previous, previous2) {
    if (!previous || !previous2) return null;
    
    // First candle is bullish, second is small, third is bearish
    if (previous2.close > previous2.open && 
        Math.abs(previous.close - previous.open) < (previous.high - previous.low) * 0.3 &&
        current.close < current.open) {
      // Third closes below midpoint of first candle
      const firstBodyMid = (previous2.open + previous2.close) / 2;
      if (current.close < firstBodyMid) {
        return {
          strength: 0.8
        };
      }
    }
    
    return null;
  }

  isThreeWhiteSoldiers(current, previous, previous2) {
    if (!previous || !previous2) return null;
    
    // All three candles are bullish with higher closes
    if (current.close > current.open && 
        previous.close > previous.open && 
        previous2.close > previous2.open &&
        current.close > previous.close &&
        previous.close > previous2.close) {
      return {
        strength: 0.85
      };
    }
    
    return null;
  }

  isThreeBlackCrows(current, previous, previous2) {
    if (!previous || !previous2) return null;
    
    // All three candles are bearish with lower closes
    if (current.close < current.open && 
        previous.close < previous.open && 
        previous2.close < previous2.open &&
        current.close < previous.close &&
        previous.close < previous2.close) {
      return {
        strength: 0.85
      };
    }
    
    return null;
  }
}

module.exports = { CandlestickAgent };