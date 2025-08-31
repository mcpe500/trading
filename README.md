# Multi-Agent Self-Adaptive Neural Network for Trading

An intelligent trading system that utilizes multiple specialized AI agents working together to make informed trading decisions. The system combines technical analysis, risk management, sentiment analysis, and adaptive neural networks to evaluate market conditions and generate trading signals.

## Features

- **Multi-Agent Architecture**: Fifteen specialized agents working in parallel
  - Trend Analysis Agent (technical indicators)
  - Risk Management Agent (volatility and position sizing)
  - Sentiment Analysis Agent (market mood assessment)
  - Adaptive Neural Network Agent (machine learning)
  - Fundamental Analysis Agent (financial metrics evaluation)
  - Pattern Recognition Agent (chart pattern detection)
  - Correlation Analysis Agent (market and sector correlation)
  - Volatility Forecasting Agent (volatility prediction)
  - Volume Analysis Agent (volume-based signals)
  - Support Resistance Agent (key level identification)
  - Mean Reversion Agent (statistical mean reversion)
  - Momentum Divergence Agent (momentum and divergence patterns)
  - Market Cycle Agent (market cycle analysis)
  - MACD Agent (Moving Average Convergence Divergence)
  - Fibonacci Retracement Agent (Fibonacci level analysis)
  - Candlestick Pattern Agent (candlestick pattern recognition)
- **Self-Adaptive Learning**: Neural network that learns from market data
- **Risk Management**: Built-in risk controls to protect capital
- **Real-time Data**: Integration with Yahoo Finance for live market data
- **Web Dashboard**: User-friendly interface for viewing trading decisions
- **Decision Logging**: All trading decisions are logged to file for analysis

## System Architecture

The system follows a multi-agent approach where each agent specializes in a different aspect of trading analysis:

1. **Trend Analysis Agent**: Evaluates technical indicators like moving averages, RSI, and momentum
2. **Sentiment Analysis Agent**: Assesses market sentiment based on price action (simplified in this example)
3. **Adaptive Neural Network Agent**: Uses machine learning to identify patterns in historical data
4. **Fundamental Analysis Agent**: Evaluates financial metrics and company fundamentals
5. **Pattern Recognition Agent**: Identifies chart patterns like double tops/bottoms and head and shoulders
6. **Correlation Analysis Agent**: Analyzes how the stock correlates with market indices and sectors
7. **Volatility Forecasting Agent**: Predicts future volatility based on historical patterns
8. **Volume Analysis Agent**: Analyzes volume patterns and volume-weighted average price (VWAP)
9. **Support Resistance Agent**: Identifies key support and resistance levels
10. **Mean Reversion Agent**: Applies mean reversion principles using statistical measures
11. **Momentum Divergence Agent**: Analyzes momentum indicators and detects divergences
12. **Market Cycle Agent**: Evaluates market cycle phases and potential reversals
13. **MACD Agent**: Analyzes Moving Average Convergence Divergence signals
14. **Fibonacci Retracement Agent**: Identifies potential reversal levels using Fibonacci ratios
15. **Candlestick Pattern Agent**: Recognizes candlestick patterns for short-term signals
16. **Risk Management Agent**: Ensures all decisions are within predefined risk parameters

The Multi-Agent System aggregates recommendations from all agents with weighted scoring and applies risk management before generating a final decision. All decisions are logged to file for later analysis and improvement.

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd trading
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Usage

1. Start the server:
   ```bash
   npm start
   ```

2. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

3. Use the dashboard to analyze stocks:
   - Enter a stock symbol (e.g., AAPL, GOOGL, MSFT)
   - Click "Analyze" to get a trading decision
   - View the final decision and confidence level

## API Endpoints

- `GET /` - Main landing page
- `GET /dashboard` - Trading dashboard
- `GET /api/stock/:symbol` - Get current stock quote
- `GET /api/trade-decision/:symbol` - Get trading decision for a symbol

## Technology Stack

- **Node.js**: JavaScript runtime environment
- **Express**: Web framework
- **EJS**: Embedded JavaScript templating
- **TensorFlow.js**: Machine learning library for the adaptive neural network
- **Yahoo Finance API**: Financial data source

## How It Works

1. When a stock symbol is submitted for analysis, the system retrieves current and historical market data
2. Each specialized agent analyzes the data from their perspective
3. The Multi-Agent System aggregates all recommendations with weighted scoring
4. The Risk Management Agent applies risk controls to the aggregated decision
5. The final decision is returned with a confidence level and reasoning

## Future Enhancements

- Integration with real sentiment data sources
- More sophisticated neural network architectures
- Backtesting capabilities
- Portfolio management features
- Real-time trading execution
- Additional technical indicators
- Enhanced market data sources

## License

This project is licensed under the ISC License.