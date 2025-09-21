import React, { useState } from 'react';

const API_MODEL = "gemini-2.5-flash-preview-05-20";

const App = () => {
  const [resumeText, setResumeText] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleAnalyze = async () => {
    if (!resumeText.trim()) {
      setError("Please paste your resume text to begin the analysis.");
      return;
    }

    setLoading(true);
    setAnalysis(null);
    setError(null);

    const userQuery = `Analyze the following resume text and provide a comprehensive analysis. ${jobTitle ? `Compare this resume to the requirements of a "${jobTitle}" position.` : ''}

Resume Text:
${resumeText}`;

    const systemPrompt = `You are a professional resume analyst. Your task is to analyze a resume, provide a rating, suggest improvements, extract key information, and generate a professional summary. You MUST respond with a single JSON object. The JSON object must have the following keys:
- rating: (integer, 1-10)
- professionalSummary: (string, a concise 2-line summary)
- highlights: (object with keys skills, projects, keywords each as an array of strings)
- suggestions: (array of strings, specific and actionable points for improvement)
- jobTitleComparison: (string, only include this key if a job title is provided in the query. Describe how the resume aligns with the job title.)`;

    const payload = {
      contents: [{ parts: [{ text: userQuery }] }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            "rating": { "type": "NUMBER" },
            "professionalSummary": { "type": "STRING" },
            "highlights": {
              "type": "OBJECT",
              "properties": {
                "skills": { "type": "ARRAY", "items": { "type": "STRING" } },
                "projects": { "type": "ARRAY", "items": { "type": "STRING" } },
                "keywords": { "type": "ARRAY", "items": { "type": "STRING" } }
              },
              "propertyOrdering": ["skills", "projects", "keywords"]
            },
            "suggestions": { "type": "ARRAY", "items": { "type": "STRING" } },
            "jobTitleComparison": { "type": "STRING", "optional": true }
          },
          "required": ["rating", "professionalSummary", "highlights", "suggestions"]
        }
      }
    };

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${API_MODEL}:generateContent?key=`;
    
    // Simple exponential backoff retry loop
    const fetchWithRetry = async (url, options, retries = 3, delay = 1000) => {
      try {
        const response = await fetch(url, options);
        if (!response.ok) {
          throw new Error(`API error: ${response.statusText}`);
        }
        return await response.json();
      } catch (e) {
        if (retries > 0) {
          await new Promise(res => setTimeout(res, delay));
          return fetchWithRetry(url, options, retries - 1, delay * 2);
        }
        throw e;
      }
    };

    try {
      const result = await fetchWithRetry(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const jsonText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (jsonText) {
        const parsedAnalysis = JSON.parse(jsonText);
        setAnalysis(parsedAnalysis);
      } else {
        setError("Failed to get a valid response from the API. Please try again.");
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred during analysis. Please check your network connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopySummary = () => {
    if (analysis?.professionalSummary) {
      navigator.clipboard.writeText(analysis.professionalSummary)
        .then(() => alert("Summary copied to clipboard!"))
        .catch(err => console.error("Failed to copy text: ", err));
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans p-6 flex items-center justify-center">
      <script src="https://cdn.tailwindcss.com"></script>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" />
      <style>{`
        body { font-family: 'Inter', sans-serif; }
      `}</style>
      <div className="w-full max-w-4xl bg-gray-800 p-8 rounded-lg shadow-xl border border-gray-700">
        <h1 className="text-4xl md:text-5xl font-bold text-center mb-2 bg-gradient-to-r from-blue-400 to-purple-500 text-transparent bg-clip-text">
          Resume Analyzer
        </h1>
        <p className="text-gray-400 text-center mb-8">
          Paste your resume text below for a quick analysis and professional summary.
        </p>
        
        <div className="space-y-6">
          <div className="flex flex-col space-y-4 md:flex-row md:space-x-4 md:space-y-0">
            <div className="flex-grow">
              <label htmlFor="resume" className="block text-sm font-medium text-gray-300 mb-2">
                Paste your resume text here:
              </label>
              <textarea
                id="resume"
                className="w-full h-64 p-4 bg-gray-700 border border-gray-600 rounded-lg text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Copy and paste your resume content here..."
              ></textarea>
            </div>
            <div>
              <label htmlFor="jobTitle" className="block text-sm font-medium text-gray-300 mb-2">
                Target Job Title (Optional):
              </label>
              <input
                type="text"
                id="jobTitle"
                className="w-full p-3 bg-gray-700 border border-gray-600 rounded-lg text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g., Software Engineer"
              />
            </div>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={loading || !resumeText.trim()}
            className="w-full py-3 px-6 rounded-lg font-bold text-white transition-all duration-300 transform hover:scale-105
            bg-gradient-to-r from-blue-500 to-purple-600
            disabled:bg-gray-600 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed"
          >
            {loading ? 'Analyzing...' : 'Analyze Resume'}
          </button>
        </div>

        {error && (
          <div className="mt-8 p-4 bg-red-800 rounded-lg text-center text-red-200 font-medium border border-red-700">
            {error}
          </div>
        )}

        {analysis && (
          <div className="mt-8 space-y-8 animate-fade-in">
            <h2 className="text-3xl font-bold text-center text-blue-300">Analysis Results</h2>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Resume Rating */}
              <div className="bg-gray-700 p-6 rounded-lg border border-gray-600">
                <h3 className="text-xl font-semibold mb-2 text-white">Resume Rating</h3>
                <div className="text-center">
                  <span className="text-6xl font-extrabold text-green-400">{analysis.rating}</span>
                  <span className="text-3xl text-gray-400">/10</span>
                </div>
                <p className="mt-2 text-sm text-gray-400 text-center">
                  A quick score to gauge overall impact and clarity.
                </p>
              </div>

              {/* Professional Summary */}
              <div className="bg-gray-700 p-6 rounded-lg border border-gray-600">
                <h3 className="text-xl font-semibold mb-2 text-white">Professional Summary</h3>
                <p className="text-gray-300 mb-4">{analysis.professionalSummary}</p>
                <button
                  onClick={handleCopySummary}
                  className="w-full py-2 px-4 rounded-lg text-sm font-medium text-white transition-all duration-200
                  bg-blue-600 hover:bg-blue-700"
                >
                  Copy to Clipboard
                </button>
              </div>
            </div>

            {/* Highlights */}
            <div className="bg-gray-700 p-6 rounded-lg border border-gray-600">
              <h3 className="text-xl font-semibold mb-4 text-white">Extracted Highlights</h3>
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <h4 className="font-semibold text-purple-300 mb-2">Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.highlights?.skills?.map((item, index) => (
                      <span key={index} className="bg-gray-800 text-gray-300 px-3 py-1 rounded-full text-sm">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-purple-300 mb-2">Projects</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.highlights?.projects?.map((item, index) => (
                      <span key={index} className="bg-gray-800 text-gray-300 px-3 py-1 rounded-full text-sm">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-purple-300 mb-2">Keywords</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.highlights?.keywords?.map((item, index) => (
                      <span key={index} className="bg-gray-800 text-gray-300 px-3 py-1 rounded-full text-sm">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Suggestions for Improvement */}
            <div className="bg-gray-700 p-6 rounded-lg border border-gray-600">
              <h3 className="text-xl font-semibold mb-4 text-white">Suggestions for Improvement</h3>
              <ul className="list-disc list-inside space-y-2 text-gray-300">
                {analysis.suggestions?.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>

            {/* Job Title Comparison */}
            {analysis.jobTitleComparison && (
              <div className="bg-gray-700 p-6 rounded-lg border border-gray-600">
                <h3 className="text-xl font-semibold mb-4 text-white">Comparison to {jobTitle} Role</h3>
                <p className="text-gray-300">{analysis.jobTitleComparison}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
