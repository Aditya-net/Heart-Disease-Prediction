document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('prediction-form');
    const btnReset = document.getElementById('btn-reset');
    const btnRetest = document.getElementById('btn-retest');
    const loadingContainer = document.getElementById('loading-container');
    const errorBanner = document.getElementById('error-banner');
    const errorMessage = document.getElementById('error-message');
    const resultCard = document.getElementById('result-card');

    // Result Card DOM Elements
    const resultIcon = document.getElementById('result-icon');
    const resultRiskLevel = document.getElementById('result-risk-level');
    const resultSummaryText = document.getElementById('result-summary-text');
    const adviceList = document.getElementById('advice-list');

    // Field Validation Definitions
    const fields = [
        { id: 'age', min: 1, max: 120, type: 'number', label: 'Age' },
        { id: 'sex', type: 'select', label: 'Sex' },
        { id: 'resting_bp', min: 50, max: 250, type: 'number', label: 'Resting Blood Pressure' },
        { id: 'cholesterol', min: 0, max: 700, type: 'number', label: 'Serum Cholesterol' },
        { id: 'fasting_bs', type: 'select', label: 'Fasting Blood Sugar' },
        { id: 'max_hr', min: 50, max: 230, type: 'number', label: 'Maximum Heart Rate' },
        { id: 'chest_pain_type', type: 'select', label: 'Chest Pain Type' },
        { id: 'resting_ecg', type: 'select', label: 'Resting ECG' },
        { id: 'exercise_angina', type: 'select', label: 'Exercise Angina' },
        { id: 'oldpeak', min: -3.0, max: 10.0, type: 'number', label: 'Oldpeak' },
        { id: 'st_slope', type: 'select', label: 'ST Slope' }
    ];

    // Helper: Clear field error states
    function clearErrors() {
        errorBanner.classList.add('hidden');
        fields.forEach(field => {
            const inputElem = document.getElementById(field.id);
            if (inputElem) {
                const group = inputElem.closest('.input-group');
                if (group) group.classList.remove('invalid');
            }
        });
    }

    // Helper: Validate Form Inputs
    function validateForm() {
        clearErrors();
        let isValid = true;
        let firstInvalidElem = null;

        fields.forEach(field => {
            const inputElem = document.getElementById(field.id);
            if (!inputElem) return;

            const val = inputElem.value.trim();
            const group = inputElem.closest('.input-group');

            if (val === '') {
                isValid = false;
                if (group) group.classList.add('invalid');
                if (!firstInvalidElem) firstInvalidElem = inputElem;
            } else if (field.type === 'number') {
                const numVal = parseFloat(val);
                if (isNaN(numVal) || numVal < field.min || numVal > field.max) {
                    isValid = false;
                    if (group) group.classList.add('invalid');
                    if (!firstInvalidElem) firstInvalidElem = inputElem;
                }
            }
        });

        if (!isValid) {
            errorMessage.textContent = 'Please fill out all required fields with valid values.';
            errorBanner.classList.remove('hidden');
            if (firstInvalidElem) {
                firstInvalidElem.focus();
            }
        }

        return isValid;
    }

    // Handle Form Submit
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!validateForm()) return;

        // Hide result card and show loading overlay
        resultCard.classList.add('hidden');
        loadingContainer.classList.remove('hidden');

        // Build Payload
        const payload = {
            age: parseFloat(document.getElementById('age').value),
            sex: document.getElementById('sex').value,
            resting_bp: parseFloat(document.getElementById('resting_bp').value),
            cholesterol: parseFloat(document.getElementById('cholesterol').value),
            fasting_bs: parseFloat(document.getElementById('fasting_bs').value),
            max_hr: parseFloat(document.getElementById('max_hr').value),
            chest_pain_type: document.getElementById('chest_pain_type').value,
            resting_ecg: document.getElementById('resting_ecg').value,
            exercise_angina: document.getElementById('exercise_angina').value,
            oldpeak: parseFloat(document.getElementById('oldpeak').value),
            st_slope: document.getElementById('st_slope').value
        };

        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            // Artificial delay for smooth UX transition feel
            await new Promise(resolve => setTimeout(resolve, 500));

            loadingContainer.classList.add('hidden');

            if (data.success) {
                renderResult(data);
            } else {
                errorMessage.textContent = data.error || 'Prediction failed. Please try again.';
                errorBanner.classList.remove('hidden');
            }

        } catch (err) {
            loadingContainer.classList.add('hidden');
            errorMessage.textContent = 'Server connection error. Please verify the backend is running.';
            errorBanner.classList.remove('hidden');
            console.error('Prediction request error:', err);
        }
    });

    // Render Prediction Results
    function renderResult(data) {
        // Reset risk classes
        resultCard.classList.remove('high-risk', 'low-risk');

        if (data.prediction === 1) {
            resultCard.classList.add('high-risk');
            resultIcon.textContent = '❤️';
            resultRiskLevel.textContent = 'High Risk';
            resultSummaryText.textContent = 'The machine learning model indicates an elevated probability of heart disease risk based on the clinical parameters provided.';
            
            adviceList.innerHTML = `
                <li>Schedule a consultation with a cardiologist for diagnostic evaluation.</li>
                <li>Discuss comprehensive cardiac diagnostics (e.g., Echocardiogram, Stress Test).</li>
                <li>Monitor blood pressure, cholesterol, and blood sugar routinely.</li>
            `;
        } else {
            resultCard.classList.add('low-risk');
            resultIcon.textContent = '💚';
            resultRiskLevel.textContent = 'Low Risk';
            resultSummaryText.textContent = 'The machine learning model indicates a low probability of heart disease risk based on the clinical parameters provided.';

            adviceList.innerHTML = `
                <li>Maintain a balanced, heart-healthy diet rich in fiber and lean nutrients.</li>
                <li>Engage in regular aerobic exercise (150+ minutes/week recommended).</li>
                <li>Continue regular annual health checkups and preventive screenings.</li>
            `;
        }

        // Unhide result card & scroll into view smoothly
        resultCard.classList.remove('hidden');
        resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // Reset Form Event
    btnReset.addEventListener('click', () => {
        form.reset();
        clearErrors();
        resultCard.classList.add('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Retest Button Event
    if (btnRetest) {
        btnRetest.addEventListener('click', () => {
            resultCard.classList.add('hidden');
            document.getElementById('age').focus();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // Real-time error clearing on input change
    fields.forEach(field => {
        const inputElem = document.getElementById(field.id);
        if (inputElem) {
            inputElem.addEventListener('input', () => {
                const group = inputElem.closest('.input-group');
                if (group) group.classList.remove('invalid');
                if (document.querySelectorAll('.input-group.invalid').length === 0) {
                    errorBanner.classList.add('hidden');
                }
            });
        }
    });
});
