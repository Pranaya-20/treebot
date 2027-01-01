// --- DOM Elements ---
const video = document.getElementById('camera');
const canvas = document.getElementById('snapshot');
const resultDiv = document.getElementById('result'); // For image preview
const analysisResultDiv = document.getElementById('analysis-result'); // For analysis results
const distanceInput = document.getElementById('distance');
const h3codeEl = document.getElementById('h3code');
let latestGeo = { lat: null, lng: null };

// --- CONFIGURATION ---
// IMPORTANT: Replace this with the API Gateway URL for your *new* Lambda function
const LAMBDA_API_ENDPOINT = "YOUR_LAMBDA_API_GATEWAY_URL_HERE";

// --- Start Camera ---
navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
  .then(stream => video.srcObject = stream)
  .catch(() => resultDiv.innerHTML = "<p>Camera access denied or unsupported.</p>");

// --- Real-Time Geolocation ---
function updateGeolocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      latestGeo.lat = pos.coords.latitude;
      latestGeo.lng = pos.coords.longitude;
      document.getElementById('location').value = `${latestGeo.lat.toFixed(6)}, ${latestGeo.lng.toFixed(6)}`;
      if (typeof h3 !== "undefined") {
        h3codeEl.innerText = h3.geoToH3(latestGeo.lat, latestGeo.lng, 9);
      }
    }, () => {
      document.getElementById('location').value = "N/A";
      h3codeEl.innerText = "N/A";
    });
  }
}
setInterval(updateGeolocation, 5000); // Check location every 5 seconds

// --- NEW: Capture, Analyze and Display Results ---
document.getElementById('capture').addEventListener('click', async () => {
  // 1. Capture image from video to canvas
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  
  const imgDataUrl = canvas.toDataURL('image/jpeg');

  // 2. Display the captured image as a preview
  resultDiv.innerHTML = `<h3>Captured Image:</h3><img src="${imgDataUrl}" style="max-width:100%;border:1px solid #ccc;">`;
  
  // 3. Validate distance input
  const distance = distanceInput.value;
  if (!distance || parseFloat(distance) <= 0) {
    analysisResultDiv.style.display = 'block';
    analysisResultDiv.innerHTML = `<p style="color:red;"><b>Error:</b> Please enter a valid distance to the tree.</p>`;
    return; // Stop the process
  }

  // 4. Show a "processing" message
  analysisResultDiv.style.display = 'block';
  analysisResultDiv.innerHTML = `<h3>Analyzing...</h3><p>Please wait while we process the image.</p>`;

  try {
    // 5. Prepare the data for the Lambda function
    // The Lambda expects a JSON object with 'image' and 'distance'.
    // We need to remove the "data:image/jpeg;base64," prefix from the image data URL.
    const base64Image = imgDataUrl.split(',')[1];
    
    const payload = {
      image: base64Image,
      distance: parseFloat(distance)
    };

    // 6. Call the Lambda function via API Gateway
    const response = await fetch(LAMBDA_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      // Try to get a more detailed error from the Lambda response body
      const errorData = await response.json();
      throw new Error(errorData.error || `Server error: ${response.status}`);
    }

    const data = await response.json();

    // 7. Display the final results
    let htmlResult = `<h3>Analysis Results</h3>`;
    htmlResult += `<p><span class="label">Detected Species:</span> ${data.species}</p>`;
    
    if (data.dimensions && data.dimensions.error) {
      htmlResult += `<p style="color:orange;"><span class="label">Dimensions:</span> ${data.dimensions.error}</p>`;
    } else if (data.dimensions) {
      htmlResult += `<p><span class="label">Total Height:</span> ${data.dimensions.totalHeight} meters</p>`;
      htmlResult += `<p><span class="label">Crown Height:</span> ${data.dimensions.crownHeight} meters</p>`;
      htmlResult += `<p><span class="label">Crown Width:</span> ${data.dimensions.crownWidth} meters</p>`;
    }

    analysisResultDiv.innerHTML = htmlResult;

  } catch (err) {
    // Display any errors that occurred during the process
    analysisResultDiv.innerHTML = `<h3 style="color:red;">An Error Occurred</h3><p>${err.message}</p>`;
  }
});