const tf = require('@tensorflow/tfjs');

class AdaptiveNeuralNetwork {
  constructor(inputSize, hiddenSize, outputSize) {
    this.inputSize = inputSize;
    this.hiddenSize = hiddenSize;
    this.outputSize = outputSize;
    
    // Create the model
    this.model = this.createModel();
    
    // Track performance
    this.performanceHistory = [];
    this.isCompiled = false;
  }
  
  createModel() {
    // Check if TensorFlow.js is available
    if (typeof tf === 'undefined') {
      console.warn('TensorFlow.js not available, using fallback');
      return null;
    }
    
    try {
      const model = tf.sequential();
      
      // Input layer
      model.add(tf.layers.dense({
        inputShape: [this.inputSize],
        units: this.hiddenSize,
        activation: 'relu'
      }));
      
      // Hidden layer
      model.add(tf.layers.dense({
        units: this.hiddenSize,
        activation: 'relu'
      }));
      
      // Output layer - we have 3 outputs: BUY, SELL, HOLD
      model.add(tf.layers.dense({
        units: this.outputSize,
        activation: 'softmax'
      }));
      
      return model;
    } catch (error) {
      console.warn('Error creating TensorFlow model, using fallback:', error);
      return null;
    }
  }
  
  compileModel() {
    if (!this.model) return false;
    
    try {
      // Compile the model
      this.model.compile({
        optimizer: 'adam',
        loss: 'categoricalCrossentropy',
        metrics: ['accuracy']
      });
      
      this.isCompiled = true;
      return true;
    } catch (error) {
      console.warn('Error compiling model:', error);
      return false;
    }
  }
  
  // Prepare data for training
  prepareData(historicalData) {
    if (!historicalData || historicalData.length < 10) {
      throw new Error('Insufficient data for training');
    }
    
    // Extract features (prices, volumes, etc.)
    const features = [];
    const labels = [];
    
    for (let i = 5; i < historicalData.length; i++) {
      // Features: previous 5 days of OHLCV data (5 days * 5 features = 25 features)
      const feature = [];
      for (let j = 5; j > 0; j--) {
        const index = Math.max(0, i - j);
        const day = historicalData[index];
        feature.push(
          day.open !== null ? day.open : 0,
          day.high !== null ? day.high : 0,
          day.low !== null ? day.low : 0,
          day.close !== null ? day.close : 0,
          day.volume !== null ? day.volume : 0
        );
      }
      
      features.push(feature);
      
      // Label: price direction (3 classes: up [1,0,0], down [0,1,0], neutral [0,0,1])
      const currentClose = historicalData[i].close;
      const previousClose = historicalData[i-1].close;
      
      // Handle null values
      if (currentClose === null || previousClose === null) {
        continue;
      }
      
      const changePercent = (currentClose - previousClose) / previousClose;
      
      // Classify the change
      let label;
      if (changePercent > 0.01) { // Up 1%
        label = [1, 0, 0]; // BUY
      } else if (changePercent < -0.01) { // Down 1%
        label = [0, 1, 0]; // SELL
      } else {
        label = [0, 0, 1]; // HOLD
      }
      
      labels.push(label);
    }
    
    // Make sure we have matching features and labels
    const minLength = Math.min(features.length, labels.length);
    if (minLength === 0) {
      throw new Error('No valid training data');
    }
    
    return {
      features: tf.tensor2d(features.slice(0, minLength)),
      labels: tf.tensor2d(labels.slice(0, minLength))
    };
  }
  
  // Train the model
  async train(historicalData, epochs = 10) {
    // If TensorFlow is not available or model creation failed, return early
    if (!this.model) {
      throw new Error('TensorFlow.js model not available');
    }
    
    // Compile model if not already compiled
    if (!this.isCompiled) {
      const compiled = this.compileModel();
      if (!compiled) {
        throw new Error('Failed to compile model');
      }
    }
    
    try {
      const { features, labels } = this.prepareData(historicalData);
      
      // Validate tensor shapes
      const featureShape = features.shape;
      const labelShape = labels.shape;
      
      if (featureShape[1] !== this.inputSize) {
        throw new Error(`Feature shape mismatch: expected ${this.inputSize}, got ${featureShape[1]}`);
      }
      
      if (labelShape[1] !== this.outputSize) {
        throw new Error(`Label shape mismatch: expected ${this.outputSize}, got ${labelShape[1]}`);
      }
      
      // Train the model
      const history = await this.model.fit(features, labels, {
        epochs: epochs,
        batchSize: Math.min(32, featureShape[0]), // Adjust batch size to data size
        validationSplit: featureShape[0] > 10 ? 0.2 : 0, // Only use validation if we have enough data
        verbose: 0
      });
      
      // Clean up tensors
      features.dispose();
      labels.dispose();
      
      // Store performance metrics
      const metrics = history.history;
      this.performanceHistory.push({
        timestamp: new Date(),
        epochs: epochs,
        loss: metrics.loss[metrics.loss.length - 1],
        accuracy: metrics.acc ? metrics.acc[metrics.acc.length - 1] : null,
        valLoss: metrics.val_loss ? metrics.val_loss[metrics.val_loss.length - 1] : null,
        valAccuracy: metrics.val_acc ? metrics.val_acc[metrics.val_acc.length - 1] : null
      });
      
      return metrics;
    } catch (error) {
      console.error('Error training neural network:', error);
      throw error;
    }
  }
  
  // Make predictions
  async predict(inputData) {
    // If TensorFlow is not available, return a default prediction
    if (!this.model) {
      // Return a neutral prediction
      return [0.33, 0.33, 0.34]; // Buy, Sell, Hold probabilities
    }
    
    try {
      // Ensure inputData is the right shape
      const inputArray = Array.isArray(inputData[0]) ? inputData : [inputData];
      const inputTensor = tf.tensor2d(inputArray);
      
      // Validate input shape
      const inputShape = inputTensor.shape;
      if (inputShape[1] !== this.inputSize) {
        throw new Error(`Input shape mismatch: expected ${this.inputSize}, got ${inputShape[1]}`);
      }
      
      // Make prediction
      const prediction = this.model.predict(inputTensor);
      
      // Convert to array
      const predictionArray = await prediction.data();
      
      // Clean up tensors
      inputTensor.dispose();
      prediction.dispose();
      
      // Ensure we return exactly 3 values
      if (predictionArray.length === 3) {
        return predictionArray;
      } else {
        // Fallback to equal probabilities
        return [0.33, 0.33, 0.34];
      }
    } catch (error) {
      console.error('Error making prediction:', error);
      // Return a neutral prediction as fallback
      return [0.33, 0.33, 0.34];
    }
  }
  
  // Save the model (browser version - would need different approach for Node.js)
  async saveModel(path) {
    if (!this.model) {
      throw new Error('No model to save');
    }
    
    try {
      // In a browser environment, we would typically save to IndexedDB
      // For Node.js, we would need a different approach
      console.warn('Model saving not implemented for this environment');
    } catch (error) {
      console.error('Error saving model:', error);
      throw error;
    }
  }
  
  // Load the model (browser version)
  async loadModel(path) {
    try {
      // In a browser environment, we would typically load from IndexedDB
      // For Node.js, we would need a different approach
      console.warn('Model loading not implemented for this environment');
    } catch (error) {
      console.error('Error loading model:', error);
      throw error;
    }
  }
}

module.exports = { AdaptiveNeuralNetwork };