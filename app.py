import os
import sys
import warnings
import joblib
import pandas as pd
import numpy as np
from flask import Flask, render_template, request, jsonify

# Suppress sklearn version warnings
warnings.filterwarnings('ignore')

app = Flask(__name__)

# Paths to PKL files
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'heart_disease_model.pkl')
SCALER_PATH = os.path.join(os.path.dirname(__file__), 'heart_disease_scaler.pkl')
COLUMNS_PATH = os.path.join(os.path.dirname(__file__), 'heart_disease_columns.pkl')

# Global variables for model, scaler, and columns
model = None
scaler = None
feature_cols = None

def load_artifacts():
    global model, scaler, feature_cols
    try:
        model = joblib.load(MODEL_PATH)
        scaler = joblib.load(SCALER_PATH)
        feature_cols = joblib.load(COLUMNS_PATH)
        print("Successfully loaded model, scaler, and feature columns.")
    except Exception as e:
        print(f"Error loading artifacts: {e}", file=sys.stderr)

# Load artifacts on startup
load_artifacts()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    if model is None or scaler is None or feature_cols is None:
        return jsonify({'success': False, 'error': 'Model artifacts not loaded properly on the server.'}), 500

    try:
        data = request.get_json()
        if not data:
            return jsonify({'success': False, 'error': 'No input data provided.'}), 400

        # Extract and validate raw inputs
        age = float(data.get('age', 0))
        sex = str(data.get('sex', '')).strip().upper()
        cp = str(data.get('chest_pain_type', '')).strip().upper()
        resting_bp = float(data.get('resting_bp', 0))
        cholesterol = float(data.get('cholesterol', 0))
        fasting_bs = float(data.get('fasting_bs', 0))
        resting_ecg = str(data.get('resting_ecg', '')).strip()
        max_hr = float(data.get('max_hr', 0))
        exercise_angina = str(data.get('exercise_angina', '')).strip().upper()
        oldpeak = float(data.get('oldpeak', 0.0))
        st_slope = str(data.get('st_slope', '')).strip()

        # Input boundary validation
        if not (1 <= age <= 120):
            return jsonify({'success': False, 'error': 'Age must be between 1 and 120.'}), 400
        if sex not in ['M', 'F']:
            return jsonify({'success': False, 'error': 'Invalid selection for Sex.'}), 400
        if cp not in ['TA', 'ATA', 'NAP', 'ASY']:
            return jsonify({'success': False, 'error': 'Invalid Chest Pain Type.'}), 400
        if not (50 <= resting_bp <= 250):
            return jsonify({'success': False, 'error': 'Resting Blood Pressure must be between 50 and 250 mm Hg.'}), 400
        if not (0 <= cholesterol <= 700):
            return jsonify({'success': False, 'error': 'Serum Cholesterol must be between 0 and 700 mg/dl.'}), 400
        if fasting_bs not in [0, 1]:
            return jsonify({'success': False, 'error': 'Fasting Blood Sugar selection is invalid.'}), 400
        if resting_ecg not in ['Normal', 'ST', 'LVH']:
            return jsonify({'success': False, 'error': 'Invalid Resting ECG selection.'}), 400
        if not (50 <= max_hr <= 230):
            return jsonify({'success': False, 'error': 'Maximum Heart Rate must be between 50 and 230 bpm.'}), 400
        if exercise_angina not in ['N', 'Y']:
            return jsonify({'success': False, 'error': 'Invalid Exercise Angina selection.'}), 400
        if not (-3.0 <= oldpeak <= 10.0):
            return jsonify({'success': False, 'error': 'Oldpeak value must be between -3.0 and 10.0.'}), 400
        if st_slope not in ['Up', 'Flat', 'Down']:
            return jsonify({'success': False, 'error': 'Invalid ST Slope selection.'}), 400

        # Construct vector matching exact columns in feature_cols
        # Columns: ['Age', 'RestingBP', 'Cholesterol', 'FastingBS', 'MaxHR', 'Oldpeak', 
        #           'Sex_M', 'ChestPainType_ATA', 'ChestPainType_NAP', 'ChestPainType_TA', 
        #           'RestingECG_Normal', 'RestingECG_ST', 'ExerciseAngina_Y', 'ST_Slope_Flat', 'ST_Slope_Up']
        input_dict = {col: 0.0 for col in feature_cols}

        input_dict['Age'] = age
        input_dict['RestingBP'] = resting_bp
        input_dict['Cholesterol'] = cholesterol
        input_dict['FastingBS'] = fasting_bs
        input_dict['MaxHR'] = max_hr
        input_dict['Oldpeak'] = oldpeak

        if sex == 'M':
            input_dict['Sex_M'] = 1.0

        if cp in ['ATA', 'NAP', 'TA']:
            input_dict[f'ChestPainType_{cp}'] = 1.0

        if resting_ecg in ['Normal', 'ST']:
            input_dict[f'RestingECG_{resting_ecg}'] = 1.0

        if exercise_angina == 'Y':
            input_dict['ExerciseAngina_Y'] = 1.0

        if st_slope in ['Flat', 'Up']:
            input_dict[f'ST_Slope_{st_slope}'] = 1.0

        # Format into pandas DataFrame with column ordering
        df = pd.DataFrame([input_dict])[feature_cols]

        # Standardize using fitted scaler
        scaled_input = scaler.transform(df)

        # Model prediction
        prediction = int(model.predict(scaled_input)[0])
        probabilities = model.predict_proba(scaled_input)[0]

        low_risk_prob = float(probabilities[0] * 100)
        high_risk_prob = float(probabilities[1] * 100)

        confidence = high_risk_prob if prediction == 1 else low_risk_prob

        return jsonify({
            'success': True,
            'prediction': prediction,
            'risk_level': 'High Risk' if prediction == 1 else 'Low Risk',
            'icon': '❤️' if prediction == 1 else '💚',
            'confidence': round(confidence, 1),
            'low_risk_prob': round(low_risk_prob, 1),
            'high_risk_prob': round(high_risk_prob, 1),
            'summary': 'The model indicates a higher probability of heart disease risk. Please consult a healthcare professional for clinical evaluation.' if prediction == 1 else 'The model indicates low probability of heart disease. Maintain a healthy lifestyle and routine health checkups.'
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
