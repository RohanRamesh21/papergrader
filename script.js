// Global variables
let studentPaperFile = null;
let answerKeyFile = null;
let currentAnswerKey = '';
let evaluationResults = null;

// DOM elements
const elements = {
    apiKey: document.getElementById('apiKey'),
    toggleApiKey: document.getElementById('toggleApiKey'),
    totalMarks: document.getElementById('totalMarks'),
    correctMarks: document.getElementById('correctMarks'),
    wrongMarks: document.getElementById('wrongMarks'),
    answerKeyText: document.getElementById('answerKeyText'),
    answerKeyFile: document.getElementById('answerKeyFile'),
    studentPaper: document.getElementById('studentPaper'),
    gradeButton: document.getElementById('gradeButton'),
    progressSection: document.getElementById('progressSection'),
    resultsSection: document.getElementById('resultsSection'),
    errorModal: document.getElementById('errorModal'),
    errorMessage: document.getElementById('errorMessage'),
    exportBtn: document.getElementById('exportBtn'),
    answerKeyPreview: document.getElementById('answerKeyPreview'),
    previewContent: document.getElementById('previewContent'),
    previewStats: document.getElementById('previewStats')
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
    elements.answerKeyFile.addEventListener('change', (e) => handleAnswerKeyFileSelect(e));
    elements.studentPaper.addEventListener('change', (e) => handleFileSelect(e, 'studentPaper'));
    
    // Answer key text input
    elements.answerKeyText.addEventListener('input', handleAnswerKeyTextInput);
    
    // Grade button
    elements.gradeButton.addEventListener('click', startGrading);
    
    // Export button
    elements.exportBtn.addEventListener('click', exportResults);
    
    // Input validation
    elements.apiKey.addEventListener('input', validateForm);
    elements.totalMarks.addEventListener('input', () => {
        validateForm();
        // If results are displayed and user changes total marks, recalculate and redisplay
        if (evaluationResults && elements.resultsSection.style.display !== 'none') {
            const recalculatedResults = calculateScore(evaluationResults);
            displayResults(recalculatedResults);
        }
    });
    elements.correctMarks.addEventListener('input', () => {
        validateForm();
        // If results are displayed and user changes marking scheme, recalculate and redisplay
        if (evaluationResults && elements.resultsSection.style.display !== 'none') {
            const recalculatedResults = calculateScore(evaluationResults);
            displayResults(recalculatedResults);
        }
    });
    elements.wrongMarks.addEventListener('input', () => {
        validateForm();
        // If results are displayed and user changes marking scheme, recalculate and redisplay
        if (evaluationResults && elements.resultsSection.style.display !== 'none') {
            const recalculatedResults = calculateScore(evaluationResults);
            displayResults(recalculatedResults);
        }
    });
    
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
    
    if (fileType === 'studentPaper') {
        studentPaperFile = file;
        displayFilePreview(file, 'studentPaper');
    }
    
    validateForm();
}

// Handle answer key file selection
function handleAnswerKeyFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.match(/(text\/plain|text\/csv|application\/csv)/)) {
        showError('Please select a valid text file (.txt or .csv).');
        return;
    }
    
    // Validate file size (max 1MB)
    if (file.size > 1024 * 1024) {
        showError('Answer key file size must be less than 1MB.');
        return;
    }
    
    answerKeyFile = file;
    
    // Read file content
    const reader = new FileReader();
    reader.onload = function(e) {
        const content = e.target.result;
        displayAnswerKeyFilePreview(file, content);
        
        // Parse and set answer key
        const parsedKey = parseAnswerKeyFromText(content);
        if (parsedKey) {
            currentAnswerKey = parsedKey;
            updateAnswerKeyPreview(parsedKey);
            validateForm();
        }
    };
    reader.readAsText(file);
}

// Handle answer key text input
function handleAnswerKeyTextInput() {
    const text = elements.answerKeyText.value.trim();
    if (text) {
        const parsedKey = parseAnswerKeyFromText(text);
        if (parsedKey) {
            currentAnswerKey = parsedKey;
            updateAnswerKeyPreview(parsedKey);
        } else {
            elements.answerKeyPreview.style.display = 'none';
            currentAnswerKey = '';
        }
    } else {
        elements.answerKeyPreview.style.display = 'none';
        currentAnswerKey = '';
    }
    validateForm();
}

// Switch between input methods
function switchInputMethod(method) {
    const manualTab = document.getElementById('manualTab');
    const fileTab = document.getElementById('fileTab');
    const manualMethod = document.getElementById('manualMethod');
    const fileMethod = document.getElementById('fileMethod');
    
    if (method === 'manual') {
        manualTab.classList.add('active');
        fileTab.classList.remove('active');
        manualMethod.style.display = 'block';
        fileMethod.style.display = 'none';
        
        // Clear file method
        if (answerKeyFile) {
            removeFile('answerKeyFile');
        }
    } else {
        fileTab.classList.add('active');
        manualTab.classList.remove('active');
        fileMethod.style.display = 'block';
        manualMethod.style.display = 'none';
        
        // Clear manual input
        elements.answerKeyText.value = '';
        elements.answerKeyPreview.style.display = 'none';
        currentAnswerKey = '';
    }
    validateForm();
}

// Display file preview for student paper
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

// Display file preview for answer key
function displayAnswerKeyFilePreview(file, content) {
    const uploadArea = document.getElementById('answerKeyFileArea');
    const uploadContent = uploadArea.querySelector('.upload-content');
    const fileInfo = document.getElementById('answerKeyFileInfo');
    const fileContent = document.getElementById('answerKeyFileContent');
    const fileName = document.getElementById('answerKeyFileName');
    
    // Hide upload content and show file info
    uploadContent.style.display = 'none';
    fileInfo.style.display = 'flex';
    
    // Set file name and content
    fileName.textContent = file.name;
    fileContent.textContent = content.substring(0, 500) + (content.length > 500 ? '...' : '');
    
    // Add visual feedback
    uploadArea.classList.add('has-file');
}

// Parse answer key from text
function parseAnswerKeyFromText(text) {
    text = text.trim().toUpperCase();
    if (!text) return null;
    
    let answerKey = '';
    
    // Format 1: "1. A, 2. C, 3. B, 4. D, 5. A"
    if (text.includes('.') && text.includes(',')) {
        const items = text.split(',');
        const answers = [];
        for (let item of items) {
            item = item.trim();
            if (item.includes('.')) {
                const parts = item.split('.');
                if (parts.length === 2) {
                    const qNum = parts[0].trim();
                    const answer = parts[1].trim();
                    if (qNum && answer && /^[A-E]$/.test(answer)) {
                        answers.push(`${qNum}. ${answer}`);
                    }
                }
            }
        }
        if (answers.length > 0) {
            answerKey = answers.join(', ');
        }
    }
    // Format 2: "1:A, 2:C, 3:B, 4:D, 5:A"
    else if (text.includes(':') && text.includes(',')) {
        const items = text.split(',');
        const answers = [];
        for (let item of items) {
            item = item.trim();
            if (item.includes(':')) {
                const parts = item.split(':');
                if (parts.length === 2) {
                    const qNum = parts[0].trim();
                    const answer = parts[1].trim();
                    if (qNum && answer && /^[A-E]$/.test(answer)) {
                        answers.push(`${qNum}. ${answer}`);
                    }
                }
            }
        }
        if (answers.length > 0) {
            answerKey = answers.join(', ');
        }
    }
    // Format 3: "ACBDA" (sequential answers)
    else if (/^[A-E]+$/.test(text) && text.length <= 100) {
        const answers = [];
        for (let i = 0; i < text.length; i++) {
            answers.push(`${i + 1}. ${text[i]}`);
        }
        answerKey = answers.join(', ');
    }
    
    return answerKey || null;
}

// Update answer key preview
function updateAnswerKeyPreview(answerKey) {
    if (!answerKey) {
        elements.answerKeyPreview.style.display = 'none';
        return;
    }
    
    // Show preview
    elements.answerKeyPreview.style.display = 'block';
    elements.previewContent.textContent = answerKey;
    
    // Calculate stats
    const questions = answerKey.split(',').length;
    const answers = answerKey.match(/[A-E]/g) || [];
    const distribution = {};
    answers.forEach(answer => {
        distribution[answer] = (distribution[answer] || 0) + 1;
    });
    
    const stats = Object.entries(distribution)
        .map(([option, count]) => `${option}: ${count}`)
        .join(' | ');
    
    elements.previewStats.innerHTML = `
        <span>Total Questions: ${questions}</span>
        <span>Distribution: ${stats}</span>
    `;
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
    if (fileType === 'studentPaper') {
        studentPaperFile = null;
    } else if (fileType === 'answerKeyFile') {
        answerKeyFile = null;
        currentAnswerKey = '';
        elements.answerKeyPreview.style.display = 'none';
    }
    
    validateForm();
}

// Setup drag and drop functionality
function setupDragAndDrop() {
    const uploadAreas = document.querySelectorAll('.upload-area');
    
    uploadAreas.forEach(area => {
        const areaId = area.id;
        let fileType = '';
        
        if (areaId === 'studentPaperArea') {
            fileType = 'studentPaper';
        } else if (areaId === 'answerKeyFileArea') {
            fileType = 'answerKeyFile';
        }
        
        if (!fileType) return;
        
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
                
                if (fileType === 'answerKeyFile') {
                    handleAnswerKeyFileSelect({ target: { files } });
                } else {
                    handleFileSelect({ target: { files } }, fileType);
                }
            }
        });
    });
}

// Validate form inputs
function validateForm() {
    const apiKey = elements.apiKey.value.trim();
    const hasStudentPaper = studentPaperFile !== null;
    const hasAnswerKey = currentAnswerKey !== '';
    const totalMarks = parseFloat(elements.totalMarks.value);
    const correctMarks = parseFloat(elements.correctMarks.value);
    const wrongMarks = parseFloat(elements.wrongMarks.value);
    
    const isValid = apiKey && hasStudentPaper && hasAnswerKey && 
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
        
        // Step 1: Evaluate student paper using provided answer key
        setStepActive('step1');
        evaluationResults = await evaluateStudentPaper();
        setStepCompleted('step1');
        
        // Step 2: Calculate results
        setStepActive('step2');
        const finalResults = calculateScore(evaluationResults);
        setStepCompleted('step2');
        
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

// Evaluate student paper using provided answer key
async function evaluateStudentPaper() {
    const apiKey = elements.apiKey.value.trim();
    const studentImageBase64 = await fileToBase64(studentPaperFile);
    
    const userPrompt = `Please evaluate the provided question paper image using the following answer key:\n\n${currentAnswerKey}`;
    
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
    
    // Get current total marks value
    const totalMarks = elements.totalMarks.value;
    
    // Update score summary
    document.getElementById('finalScore').textContent = `${results.score.toFixed(2)}/${totalMarks}`;
    document.getElementById('correctCount').textContent = results.correctCount;
    document.getElementById('wrongCount').textContent = results.wrongCount;
    document.getElementById('unansweredCount').textContent = results.unansweredCount;
    
    // Display answer key used
    document.getElementById('answerKeyDisplay').textContent = currentAnswerKey;
    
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
    const steps = ['step1', 'step2'];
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
        answerKey: currentAnswerKey,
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
