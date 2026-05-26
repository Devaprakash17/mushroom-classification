import React, { useState } from 'react';

// Main App component
const App = () => {
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [mushroomInfo, setMushroomInfo] = useState({ name: '', sideEffects: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Handles image file selection
  const handleImageChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result); // Set image preview
      };
      reader.readAsDataURL(file); // Read file as data URL for preview
      setError(''); // Clear any previous errors
      setMushroomInfo({ name: '', sideEffects: '' }); // Clear previous info
    } else {
      setSelectedImage(null);
      setImagePreview(null);
    }
  };

  // Converts Blob/File to Base64 string
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result.split(',')[1]); // Get base64 part
      reader.onerror = (error) => reject(error);
    });
  };

  // Calls the Gemini API to get mushroom information
  const identifyMushroom = async () => {
    if (!selectedImage) {
      setError('Please select an image first.');
      return;
    }

    setLoading(true);
    setError('');
    setMushroomInfo({ name: '', sideEffects: '' });

    try {
      const base64ImageData = await fileToBase64(selectedImage);

      let chatHistory = [];
      const prompt = "Identify the mushroom in this image. Provide its common name and any known side effects or toxicity if consumed. If it's edible, state that. If you cannot identify it or its effects, please state so.";
      chatHistory.push({ role: "user", parts: [{ text: prompt }] });

      const payload = {
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: selectedImage.type,
                  data: base64ImageData
                }
              }
            ]
          }
        ],
      };

      // API key is automatically provided by the Canvas environment
      const apiKey = "AIzaSyB0P50SaDO1_26Yecz0NbJvwlsUsnYq5Jc";
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

      // Exponential backoff for API calls
      let response;
      let retries = 0;
      const maxRetries = 5;
      const initialDelay = 1000; // 1 second

      while (retries < maxRetries) {
        try {
          response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (response.status === 429) { // Too Many Requests
            const delay = initialDelay * Math.pow(2, retries);
            console.warn(`Rate limit hit. Retrying in ${delay / 1000} seconds...`);
            await new Promise(res => setTimeout(res, delay));
            retries++;
            continue;
          }

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`API error: ${response.status} ${response.statusText} - ${errorData.error.message}`);
          }

          break; // Success, exit loop
        } catch (fetchError) {
          if (retries === maxRetries - 1) {
            throw fetchError; // Re-throw if max retries reached
          }
          console.error(`Fetch attempt ${retries + 1} failed:`, fetchError);
          retries++;
        }
      }

      const result = await response.json();

      if (result.candidates && result.candidates.length > 0 &&
        result.candidates[0].content && result.candidates[0].content.parts &&
        result.candidates[0].content.parts.length > 0) {
        const text = result.candidates[0].content.parts[0].text;

        // Attempt to parse the response into name and side effects
        const nameMatch = text.match(/Name:\s*(.*?)(\n|$)/i);
        const sideEffectsMatch = text.match(/Side Effects:\s*(.*?)(\n|$)/i);
        const toxicityMatch = text.match(/Toxicity:\s*(.*?)(\n|$)/i);
        const edibleMatch = text.match(/Edible:\s*(.*?)(\n|$)/i);

        let name = nameMatch ? nameMatch[1].trim() : 'Not specified';
        let sideEffects = '';

        if (sideEffectsMatch) {
            sideEffects = sideEffectsMatch[1].trim();
        } else if (toxicityMatch) {
            sideEffects = `Toxicity: ${toxicityMatch[1].trim()}`;
        } else if (edibleMatch) {
            sideEffects = `Edible: ${edibleMatch[1].trim()}`;
        } else {
            // Fallback if specific patterns aren't found, just display the full text
            sideEffects = text;
        }

        setMushroomInfo({ name, sideEffects });

      } else {
        setError('Could not get a valid response from the API. Please try again.');
        console.error('Unexpected API response structure:', result);
      }

    } catch (err) {
      setError(`Failed to identify mushroom: ${err.message}`);
      console.error('Error identifying mushroom:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-lg shadow-xl p-6 md:p-8 w-full max-w-2xl">
        <h1 className="text-3xl font-bold text-gray-800 mb-6 text-center">Mushroom Identifier</h1>

        {/* Image Upload Section */}
        <div className="mb-6 border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors duration-200">
          <label htmlFor="image-upload" className="cursor-pointer">
            <input
              id="image-upload"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="Selected Preview"
                className="max-h-64 mx-auto rounded-md object-contain mb-4 shadow-md"
              />
            ) : (
              <div className="text-gray-500">
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  ></path>
                </svg>
                <p className="mt-2 text-sm">Drag and drop an image here, or click to select</p>
                <p className="text-xs text-gray-400">PNG, JPG, GIF up to 5MB</p>
              </div>
            )}
          </label>
        </div>

        {/* Action Button */}
        <button
          onClick={identifyMushroom}
          disabled={loading || !selectedImage}
          className={`w-full py-3 px-4 rounded-md text-white font-semibold transition-all duration-300
            ${loading || !selectedImage
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
            }`}
        >
          {loading ? (
            <div className="flex items-center justify-center">
              <svg className="animate-spin h-5 w-5 mr-3 text-white" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Identifying...
            </div>
          ) : (
            'Identify Mushroom'
          )}
        </button>

        {/* Error Message */}
        {error && (
          <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-md">
            <p className="font-medium">Error:</p>
            <p>{error}</p>
          </div>
        )}

        {/* Results Display */}
        {mushroomInfo.name && (
          <div className="mt-6 p-6 bg-green-50 border border-green-200 rounded-lg shadow-md">
            <h2 className="text-xl font-bold text-green-800 mb-3">Identification Results:</h2>
            <p className="text-gray-700 mb-2">
              <strong className="text-green-700">Name:</strong> {mushroomInfo.name}
            </p>
            <p className="text-gray-700">
              <strong className="text-green-700">Side Effects/Details:</strong> {mushroomInfo.sideEffects}
            </p>
          </div>
        )}

        {/* Disclaimer */}
        <div className="mt-6 text-sm text-gray-500 text-center">
          <p>
            <strong className="text-red-600">Disclaimer:</strong> This tool uses AI for identification and should not be used as the sole basis for determining edibility or toxicity. Always consult with a professional mycologist or expert before consuming any wild mushrooms.
          </p>
        </div>
      </div>
    </div>
  );
};

export default App;
