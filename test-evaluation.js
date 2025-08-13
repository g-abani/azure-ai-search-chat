/**
 * RAG Evaluation Test Suite
 * 
 * This script demonstrates how to evaluate your RAG system
 * using various approaches and test cases.
 */

const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const BASE_URL = 'http://localhost:3000';

// Test cases for evaluation
const TEST_CASES = [
  {
    question: "What are the business goals in the Page generator PRD?",
    expectedAnswer: "The business goals include increasing operational efficiency, reducing turnaround time, lightening GWP team workload, and enabling faster go-to-market execution.",
    category: "factual_retrieval"
  },
  {
    question: "Who is the document owner for the Go to App Nav CTAs project?",
    expectedAnswer: "Mark Levitt is the document owner.",
    category: "specific_information"
  },
  {
    question: "What is the target date for initial implementation?",
    expectedAnswer: "Initial implementation was targeted for January 30, 2025 and was completed.",
    category: "date_information"
  },
  {
    question: "Summarize the main objectives of the project",
    expectedAnswer: "The main objectives are to increase web application engagement through improved navigation, ensure page-specific control over CTA hierarchy, and support Sign-in and Adobe Home centralization strategy.",
    category: "summarization"
  }
];

async function runEvaluationTests() {
  console.log('🔍 Starting RAG Evaluation Tests...\n');
  
  const results = [];
  
  for (const testCase of TEST_CASES) {
    console.log(`Testing: ${testCase.question}`);
    console.log(`Category: ${testCase.category}\n`);
    
    try {
      // 1. Get answer from chat API
      const chatResponse = await fetch(`${BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: testCase.question,
          conversationId: `test-${Date.now()}`
        })
      });
      
      const chatData = await chatResponse.json();
      
      if (!chatResponse.ok) {
        throw new Error(`Chat API error: ${chatData.error}`);
      }
      
      // 2. Evaluate the response
      const evaluationResponse = await fetch(`${BASE_URL}/api/evaluate/quick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: testCase.question,
          answer: chatData.response,
          context: chatData.sources || []
        })
      });
      
      const evaluationData = await evaluationResponse.json();
      
      if (!evaluationResponse.ok) {
        throw new Error(`Evaluation API error: ${evaluationData.error}`);
      }
      
      const result = {
        question: testCase.question,
        category: testCase.category,
        answer: chatData.response,
        expectedAnswer: testCase.expectedAnswer,
        metrics: evaluationData.metrics,
        sources_count: chatData.sources?.length || 0,
        response_length: chatData.response.length
      };
      
      results.push(result);
      
      console.log(`✅ Answer: ${chatData.response.substring(0, 150)}...`);
      console.log(`📊 Quick Metrics:`, evaluationData.metrics);
      console.log(`📚 Sources Found: ${chatData.sources?.length || 0}`);
      console.log('─'.repeat(80) + '\n');
      
    } catch (error) {
      console.error(`❌ Error testing "${testCase.question}":`, error.message);
      console.log('─'.repeat(80) + '\n');
    }
  }
  
  // Calculate aggregate statistics
  if (results.length > 0) {
    console.log('📈 AGGREGATE RESULTS');
    console.log('='.repeat(50));
    
    const avgMetrics = {
      relevance: 0,
      faithfulness: 0,
      completeness: 0
    };
    
    let validResults = 0;
    
    results.forEach(result => {
      if (result.metrics && typeof result.metrics.relevance === 'number') {
        avgMetrics.relevance += result.metrics.relevance || 0;
        avgMetrics.faithfulness += result.metrics.faithfulness || 0;
        avgMetrics.completeness += result.metrics.completeness || 0;
        validResults++;
      }
    });
    
    if (validResults > 0) {
      avgMetrics.relevance /= validResults;
      avgMetrics.faithfulness /= validResults;
      avgMetrics.completeness /= validResults;
      
      console.log(`Average Relevance: ${avgMetrics.relevance.toFixed(2)}/10`);
      console.log(`Average Faithfulness: ${avgMetrics.faithfulness.toFixed(2)}/10`);
      console.log(`Average Completeness: ${avgMetrics.completeness.toFixed(2)}/10`);
      console.log(`Total Tests: ${results.length}`);
      console.log(`Valid Evaluations: ${validResults}`);
    }
    
    // Category breakdown
    const categories = {};
    results.forEach(result => {
      if (!categories[result.category]) {
        categories[result.category] = [];
      }
      categories[result.category].push(result);
    });
    
    console.log('\n📊 CATEGORY BREAKDOWN');
    console.log('='.repeat(30));
    Object.entries(categories).forEach(([category, categoryResults]) => {
      console.log(`${category}: ${categoryResults.length} tests`);
    });
  }
  
  console.log('\n✨ Evaluation completed!');
  return results;
}

// Advanced evaluation using OpenAI (if configured)
async function runAdvancedEvaluation() {
  console.log('\n🤖 Running Advanced AI-based Evaluation...\n');
  
  const testCase = TEST_CASES[0]; // Use first test case
  
  try {
    // Get chat response
    const chatResponse = await fetch(`${BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: testCase.question,
        conversationId: `advanced-test-${Date.now()}`
      })
    });
    
    const chatData = await chatResponse.json();
    
    if (!chatResponse.ok) {
      throw new Error(`Chat API error: ${chatData.error}`);
    }
    
    // Run advanced evaluation
    const evaluationResponse = await fetch(`${BASE_URL}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: testCase.question,
        answer: chatData.response,
        context: chatData.sources || [],
        expectedAnswer: testCase.expectedAnswer
      })
    });
    
    const evaluationData = await evaluationResponse.json();
    
    if (!evaluationResponse.ok) {
      console.log('⚠️  Advanced evaluation not available:', evaluationData.error);
      return;
    }
    
    console.log('🎯 ADVANCED EVALUATION RESULTS');
    console.log('='.repeat(40));
    console.log(`Question: ${testCase.question}`);
    console.log(`Answer: ${chatData.response.substring(0, 200)}...`);
    console.log('\n📊 Detailed Metrics:');
    console.log(`Overall Score: ${evaluationData.evaluation.overall_score}/10`);
    console.log(`Faithfulness: ${evaluationData.evaluation.faithfulness}/10`);
    console.log(`Relevance: ${evaluationData.evaluation.relevance}/10`);
    console.log(`Coherence: ${evaluationData.evaluation.coherence}/10`);
    console.log(`Completeness: ${evaluationData.evaluation.completeness}/10`);
    console.log(`Context Relevance: ${evaluationData.evaluation.context_relevance}/10`);
    console.log(`\n💡 Explanation: ${evaluationData.evaluation.explanation}`);
    console.log(`\n🔧 Recommendations:`);
    evaluationData.evaluation.recommendations.forEach((rec, idx) => {
      console.log(`   ${idx + 1}. ${rec}`);
    });
    
  } catch (error) {
    console.error('❌ Advanced evaluation failed:', error.message);
  }
}

// Main execution
async function main() {
  try {
    // Check if server is running
    const healthResponse = await fetch(`${BASE_URL}/health`);
    if (!healthResponse.ok) {
      throw new Error('Server is not running. Please start the server first.');
    }
    
    console.log('✅ Server is running. Starting evaluation...\n');
    
    // Run basic evaluations
    await runEvaluationTests();
    
    // Run advanced evaluation if available
    await runAdvancedEvaluation();
    
  } catch (error) {
    console.error('❌ Evaluation failed:', error.message);
    console.log('\n💡 Make sure the server is running: npm start');
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { runEvaluationTests, runAdvancedEvaluation, TEST_CASES };
