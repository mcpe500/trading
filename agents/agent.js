class Agent {
  constructor(id, name, specialty) {
    this.id = id;
    this.name = name;
    this.specialty = specialty;
    this.performance = 0;
    this.decisions = [];
  }

  // Method to be implemented by subclasses
  makeDecision(symbol, data) {
    throw new Error('makeDecision method must be implemented by subclass');
  }

  // Update agent's performance based on decision outcomes
  updatePerformance(outcome) {
    this.performance = (this.performance * 0.9) + (outcome * 0.1); // Exponential moving average
    this.decisions.push({
      timestamp: new Date(),
      outcome: outcome
    });
  }

  // Reset performance metrics
  resetPerformance() {
    this.performance = 0;
    this.decisions = [];
  }
}

module.exports = { Agent };