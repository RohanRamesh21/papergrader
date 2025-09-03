// Global variables
let cleanPaperFile = null;
let studentPaperFile = null;
let generatedAnswerKey = '';
let evaluationResults = null;

// DOM elements
const elements = {
    apiKey: document.getElementById('apiKey'),
    toggleApiKey: document.getElementById('toggleApiKey'),
    totalMarks: document.getElementById('totalMarks'),
    correctMarks: document.getElementById('correctMarks'),
    wrongMarks: document.getElementById('wrongMarks'),
    cleanPaper: document.getElementById('cleanPaper'),
    studentPaper: document.getElementById('studentPaper'),
    gradeButton: document.getElementById('gradeButton'),
    progressSection: document.getElementById('progressSection'),
    resultsSection: document.getElementById('resultsSection'),
    errorModal: document.getElementById('errorModal'),
    errorMessage: document.getElementById('errorMessage'),
    exportBtn: document.getElementById('exportBtn')
};

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    loadSavedSettings();
});

// Initialize all event listeners
function initializeEventListeners() {
    // API key toggle
    elements.toggleApiKey.addEventListener('click', toggleApiKeyVisibility);
    
    // File inputs
    elements.cleanPaper.addEventListener('change', (e) => handleFileSelect(e, 'cleanPaper'));
    elements.studentPaper.addEventListener('change', (e) => handleFileSelect(e, 'studentPaper'));
    
    // Grade button
    elements.gradeButton.addEventListener('click', startGrading);
    
    // Export button
    elements.exportBtn.addEventListener('click', exportResults);
    
    // Input validation
    elements.apiKey.addEventListener('input', validateForm);
    elements.totalMarks.addEventListener('input', validateForm);
    elements.correctMarks.addEventListener('input', validateForm);
    elements.wrongMarks.addEventListener('input', validateForm);
    
    // Save settings on change
    elements.apiKey.addEventListener('input', saveSettings);
    elements.totalMarks.addEventListener('input', saveSettings);
    elements.correctMarks.addEventListener('input', saveSettings);
    elements.wrongMarks.addEventListener('input', saveSettings);
    
    // Drag and drop
    setupDragAndDrop();
}

// Toggle API key visibility
function toggleApiKeyVisibility() {
    const input = elements.apiKey;
    const icon = elements.toggleApiKey.querySelector('i');
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fas fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fas fa-eye';
    }
}

// Handle file selection
function handleFileSelect(event, fileType) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file (JPEG, PNG, GIF, BMP).');
        return;
    }
    
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
        showError('File size must be less than 10MB.');
        return;
    }
    
    if (fileType === 'cleanPaper') {
        cleanPaperFile = file;
        displayFilePreview(file, 'cleanPaper');
    } else {
        studentPaperFile = file;
        displayFilePreview(file, 'studentPaper');
    }
    
    validateForm();
}

// Display file preview
function displayFilePreview(file, fileType) {
    const uploadArea = document.getElementById(`${fileType}Area`);
    const uploadContent = uploadArea.querySelector('.upload-content');
    const fileInfo = document.getElementById(`${fileType}Info`);
    const preview = document.getElementById(`${fileType}Preview`);
    const fileName = document.getElementById(`${fileType}Name`);
    
    // Hide upload content and show file info
    uploadContent.style.display = 'none';
    fileInfo.style.display = 'flex';
    
    // Set file name
    fileName.textContent = file.name;
    
    // Create file preview
    const reader = new FileReader();
    reader.onload = function(e) {
        preview.src = e.target.result;
    };
    reader.readAsDataURL(file);
    
    // Add visual feedback
    uploadArea.classList.add('has-file');
}

// Remove file
function removeFile(fileType) {
    const uploadArea = document.getElementById(`${fileType}Area`);
    const uploadContent = uploadArea.querySelector('.upload-content');
    const fileInfo = document.getElementById(`${fileType}Info`);
    const input = document.getElementById(fileType);
    
    // Reset file input
    input.value = '';
    
    // Reset UI
    uploadContent.style.display = 'block';
    fileInfo.style.display = 'none';
    uploadArea.classList.remove('has-file');
    
    // Reset file variables
    if (fileType === 'cleanPaper') {
        cleanPaperFile = null;
    } else {
        studentPaperFile = null;
    }
    
    validateForm();
}

// Setup drag and drop functionality
function setupDragAndDrop() {
    const uploadAreas = document.querySelectorAll('.upload-area');
    
    uploadAreas.forEach(area => {
        const fileType = area.id.replace('Area', '');
        
        area.addEventListener('dragover', (e) => {
            e.preventDefault();
            area.style.borderColor = '#667eea';
            area.style.background = 'rgba(102, 126, 234, 0.1)';
        });
        
        area.addEventListener('dragleave', (e) => {
            e.preventDefault();
            area.style.borderColor = '#cbd5e0';
            area.style.background = '#f8fafc';
        });
        
        area.addEventListener('drop', (e) => {
            e.preventDefault();
            area.style.borderColor = '#cbd5e0';
            area.style.background = '#f8fafc';
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                const input = document.getElementById(fileType);
                input.files = files;
                handleFileSelect({ target: { files } }, fileType);
            }
        });
    });
}

// Validate form inputs
function validateForm() {
    const apiKey = elements.apiKey.value.trim();
    const hasFiles = cleanPaperFile && studentPaperFile;
    const totalMarks = parseFloat(elements.totalMarks.value);
    const correctMarks = parseFloat(elements.correctMarks.value);
    const wrongMarks = parseFloat(elements.wrongMarks.value);
    
    const isValid = apiKey && hasFiles && 
                   totalMarks > 0 && correctMarks > 0 && wrongMarks >= 0;
    
    elements.gradeButton.disabled = !isValid;
}

// Convert file to base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Start the grading process
async function startGrading() {
    try {
        // Disable button and show loading
        elements.gradeButton.disabled = true;
        elements.gradeButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
        elements.gradeButton.classList.add('loading');
        
        // Show progress section
        elements.progressSection.style.display = 'block';
        elements.resultsSection.style.display = 'none';
        
        // Reset progress steps
        resetProgressSteps();
        
        // Step 1: Generate answer key
        setStepActive('step1');
        generatedAnswerKey = await generateAnswerKey();
        setStepCompleted('step1');
        
        // Step 2: Evaluate student paper
        setStepActive('step2');
        evaluationResults = await evaluateStudentPaper();
        setStepCompleted('step2');
        
        // Step 3: Calculate results
        setStepActive('step3');
        const finalResults = calculateScore(evaluationResults);
        setStepCompleted('step3');
        
        // Display results
        displayResults(finalResults);
        
        // Show success message
        showSuccess('Grading completed successfully!');
        
    } catch (error) {
        console.error('Grading error:', error);
        showError(`Grading failed: ${error.message}`);
    } finally {
        // Reset button
        elements.gradeButton.disabled = false;
        elements.gradeButton.innerHTML = '<i class="fas fa-calculator"></i> Start Grading';
        elements.gradeButton.classList.remove('loading');
        validateForm();
    }
}

// Generate answer key from clean paper
async function generateAnswerKey() {
    const apiKey = elements.apiKey.value.trim();
    const cleanImageBase64 = await fileToBase64(cleanPaperFile);
    
    const payload = {
        contents: [{
            parts: [
                { text: "Generate the answer key for this question paper." },
                { inlineData: { mimeType: "image/jpeg", data: cleanImageBase64 } }
            ]
        }],
        systemInstruction: {
            parts: [{
                text: `You are an expert AI assistant specialized in analyzing educational documents and exams.
Your task is to analyze the provided image of a multiple-choice question paper and determine the correct answer for each question.

Your instructions are:
1. Read each question carefully.
2. Determine the correct option (e.g., A, B, C, D) for every question on the paper.
3. Return ONLY a single string containing the complete answer key.
4. The format must be a comma-separated list of question numbers followed by their correct answers.

Example of the required output format:
'1. A, 2. C, 3. B, 4. D, 5. A'

Do not include any other text, explanations, code blocks (like \`\`\`json), or introductory phrases. Your entire response must be just the answer key string.`
            }]
        }
    };
    
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`API Error: ${errorData.error?.message || 'Unknown error'}`);
    }
    
    const data = await response.json();
    const answerKey = data.candidates[0].content.parts[0].text.trim();
    
    if (!answerKey) {
        throw new Error('Failed to generate answer key from the clean paper');
    }
    
    return answerKey;
}

// Evaluate student paper
async function evaluateStudentPaper() {
    const apiKey = elements.apiKey.value.trim();
    const studentImageBase64 = await fileToBase64(studentPaperFile);
    
    const userPrompt = `Please evaluate the provided question paper image using the following answer key:\n\n${generatedAnswerKey}`;
    
    const payload = {
        contents: [{
            parts: [
                { text: userPrompt },
                { inlineData: { mimeType: "image/jpeg", data: studentImageBase64 } }
            ]
        }],
        systemInstruction: {
            parts: [{
                text: `You are an expert AI exam evaluator. Your task is to analyze an image of a multiple-choice question paper where a student has marked their answers.

You will be given:
1. An image of the question paper with ticked answers.
2. A correct answer key.

Your instructions are:
1. Carefully examine the image to identify each question number and the option (e.g., A, B, C, D) that the student has ticked or marked as their answer.
2. Compare the student's marked answer for each question with the correct answer provided in the answer key.
3. If a question is not attempted or the mark is ambiguous, mark it as "Unanswered".
4. You MUST return the result in a structured JSON format. The JSON object should have a single key "evaluation" which is an array of objects.
5. Each object in the array should contain "questionNumber", "studentAnswer", and "correctAnswer".

Example of expected JSON output:
{
  "evaluation": [
    { "questionNumber": 1, "studentAnswer": "A", "correctAnswer": "A" },
    { "questionNumber": 2, "studentAnswer": "C", "correctAnswer": "B" }
  ]
}

Do not include any explanations or introductory text outside of the JSON object.`
            }]
        },
        generationConfig: { responseMimeType: "application/json" }
    };
    
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`API Error: ${errorData.error?.message || 'Unknown error'}`);
    }
    
    const data = await response.json();
    const evaluationText = data.candidates[0].content.parts[0].text;
    const evaluationData = JSON.parse(evaluationText);
    
    if (!evaluationData.evaluation || !Array.isArray(evaluationData.evaluation)) {
        throw new Error('Invalid evaluation response format');
    }
    
    return evaluationData.evaluation;
}

// Calculate final score
function calculateScore(evaluationData) {
    const totalMarks = parseFloat(elements.totalMarks.value);
    const correctMarks = parseFloat(elements.correctMarks.value);
    const wrongMarks = parseFloat(elements.wrongMarks.value);
    
    let score = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;
    const detailedResults = [];
    
    for (const item of evaluationData) {
        const studentAns = item.studentAnswer?.trim() || '';
        const correctAns = item.correctAnswer?.trim() || '';
        let resultStatus = '';
        
        if (studentAns.toLowerCase() === 'unanswered' || !studentAns) {
            unansweredCount++;
            resultStatus = 'Unanswered';
        } else if (studentAns.toLowerCase() === correctAns.toLowerCase()) {
            correctCount++;
            score += correctMarks;
            resultStatus = 'Correct';
        } else {
            wrongCount++;
            score -= wrongMarks;
            resultStatus = 'Wrong';
        }
        
        detailedResults.push({
            ...item,
            resultStatus
        });
    }
    
    // Ensure score doesn't go below 0 or above total marks
    score = Math.max(0, Math.min(score, totalMarks));
    
    return {
        score,
        correctCount,
        wrongCount,
        unansweredCount,
        totalQuestions: evaluationData.length,
        detailedResults
    };
}

// Display results
function displayResults(results) {
    // Show results section
    elements.resultsSection.style.display = 'block';
    elements.progressSection.style.display = 'none';
    
    // Update score summary
    document.getElementById('finalScore').textContent = `${results.score.toFixed(2)}/${elements.totalMarks.value}`;
    document.getElementById('correctCount').textContent = results.correctCount;
    document.getElementById('wrongCount').textContent = results.wrongCount;
    document.getElementById('unansweredCount').textContent = results.unansweredCount;
    
    // Display answer key
    document.getElementById('answerKeyDisplay').textContent = generatedAnswerKey;
    
    // Populate detailed results table
    const tbody = document.getElementById('resultsTableBody');
    tbody.innerHTML = '';
    
    results.detailedResults.forEach(item => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${item.questionNumber}</td>
            <td>${item.studentAnswer || 'N/A'}</td>
            <td>${item.correctAnswer || 'N/A'}</td>
            <td class="result-${item.resultStatus.toLowerCase()}">${item.resultStatus}</td>
        `;
    });
    
    // Add success animation
    elements.resultsSection.classList.add('success-animation');
    setTimeout(() => {
        elements.resultsSection.classList.remove('success-animation');
    }, 600);
    
    // Scroll to results
    elements.resultsSection.scrollIntoView({ behavior: 'smooth' });
}

// Progress step management
function resetProgressSteps() {
    const steps = ['step1', 'step2', 'step3'];
    steps.forEach(stepId => {
        const step = document.getElementById(stepId);
        step.classList.remove('active', 'completed');
        const statusIcon = step.querySelector('.step-status i');
        statusIcon.className = 'fas fa-clock';
    });
}

function setStepActive(stepId) {
    const step = document.getElementById(stepId);
    step.classList.add('active');
    const statusIcon = step.querySelector('.step-status i');
    statusIcon.className = 'fas fa-spinner fa-spin';
}

function setStepCompleted(stepId) {
    const step = document.getElementById(stepId);
    step.classList.remove('active');
    step.classList.add('completed');
    const statusIcon = step.querySelector('.step-status i');
    statusIcon.className = 'fas fa-check';
}

// Export results
function exportResults() {
    if (!evaluationResults) {
        showError('No results to export. Please complete grading first.');
        return;
    }
    
    const results = calculateScore(evaluationResults);
    
    const exportData = {
        timestamp: new Date().toISOString(),
        configuration: {
            totalMarks: elements.totalMarks.value,
            correctMarks: elements.correctMarks.value,
            wrongMarks: elements.wrongMarks.value
        },
        answerKey: generatedAnswerKey,
        summary: {
            finalScore: results.score,
            correctCount: results.correctCount,
            wrongCount: results.wrongCount,
            unansweredCount: results.unansweredCount,
            totalQuestions: results.totalQuestions
        },
        detailedResults: results.detailedResults
    };
    
    // Create and download JSON file
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grading-results-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showSuccess('Results exported successfully!');
}

// Save settings to localStorage
function saveSettings() {
    const settings = {
        apiKey: elements.apiKey.value,
        totalMarks: elements.totalMarks.value,
        correctMarks: elements.correctMarks.value,
        wrongMarks: elements.wrongMarks.value
    };
    localStorage.setItem('gradingSettings', JSON.stringify(settings));
}

// Load saved settings from localStorage
function loadSavedSettings() {
    const saved = localStorage.getItem('gradingSettings');
    if (saved) {
        try {
            const settings = JSON.parse(saved);
            if (settings.apiKey) elements.apiKey.value = settings.apiKey;
            if (settings.totalMarks) elements.totalMarks.value = settings.totalMarks;
            if (settings.correctMarks) elements.correctMarks.value = settings.correctMarks;
            if (settings.wrongMarks) elements.wrongMarks.value = settings.wrongMarks;
            validateForm();
        } catch (e) {
            console.warn('Failed to load saved settings:', e);
        }
    }
}

// Show error modal
function showError(message) {
    elements.errorMessage.textContent = message;
    elements.errorModal.classList.add('show');
}

// Show success message
function showSuccess(message) {
    // Create temporary success notification
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #48bb78, #38a169);
        color: white;
        padding: 15px 20px;
        border-radius: 10px;
        box-shadow: 0 4px 20px rgba(72, 187, 120, 0.3);
        z-index: 1001;
        animation: slideInRight 0.3s ease;
        font-weight: 600;
    `;
    notification.innerHTML = `<i class="fas fa-check-circle"></i> ${message}`;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Close modal
function closeModal() {
    elements.errorModal.classList.remove('show');
}

// Add CSS animations for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Close modal when clicking outside
elements.errorModal.addEventListener('click', (e) => {
    if (e.target === elements.errorModal) {
        closeModal();
    }
});

// Handle escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.errorModal.classList.contains('show')) {
        closeModal();
    }
});
