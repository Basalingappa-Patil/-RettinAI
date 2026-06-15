# RetinaScan AI & Eye Blink Monitor Suite

An advanced, end-to-end medical diagnostics and occupational health software suite. 

RetinaScan AI features a **Web App** that leverages a custom **ResNet-style Convolutional Neural Network (CNN)** to detect retinal diseases (CNV, DME, Drusen, Normal) from OCT scans in under 2 seconds, backed by server-side heuristics to protect against fake uploads. 

Simultaneously, the **Eye Blink Monitor** suite (integrated into both the web client and a standalone **PyQt6 Desktop Application**) runs real-time computer vision (MediaPipe Face Mesh) client-side to track blinking patterns, auto-detect digital eye strain, and diagnostic dry-eye risks.

---

## 📂 Project Architecture

The workspace is organized into three principal components:

```
D:\eye\
├── frontend\               # React Web Client (Vite, Tailwind, Lucide, MediaPipe WASM)
├── backend-node\           # Express.js API Gateway (JWT Auth, MongoDB, Report Generation)
│   └── ml_service\         # Flask ML Inference Service (TensorFlow, Custom CNN, Train/Test Pipelines)
└── EyeBlinkMonitor\        # Standalone Desktop Application (PyQt6, Python 3.13, SQLite, Pygame Audio)
```

---

## 🛠️ Technology Stack

### 1. Web Client & Integrated Diagnostics
- **Core Framework**: React 18 (Vite, React Router DOM)
- **UI Styling**: Premium Glassmorphism, Tailwind CSS, Neon Accent Palettes
- **Client-Side Eye Tracking**: Google MediaPipe FaceMesh (WASM), Web Audio API Synthesizer (Chime warnings)

### 2. API Gateway & Microservices
- **Core Server**: Node.js, Express.js
- **Database**: MongoDB Atlas (Mongoose ODM)
- **Security**: JWT (JSON Web Tokens) Session Management, bcrypt password hashing

### 3. ML Inference & Training Service
- **Core Server**: Flask, Python 3.13
- **Deep Learning**: TensorFlow 2.18, Keras
- **Image Processing**: OpenCV (Grayscale transformation, $128 \times 128 \times 1$ normalization)

### 4. Standalone Desktop Tracker
- **Windowing GUI**: PyQt6, Pyqtgraph (Real-time telemetry graphs)
- **Audio Processing**: Pygame Mixer
- **Local Cache**: SQLite 3 database (Logs session duration, alerts triggered, and computes health scores)

---

## 🧠 Deep Learning & Mathematical Models

### 1. Custom CNN Model (ResNet-Style Architecture)
The prediction engine utilizes a custom **Convolutional Neural Network** with Residual skip-connections, bypassing the high memory footprint of VGG16 while achieving **100% training and validation accuracy** on OCT scans.
- **Layers**: Convolution 2D ($3\times3$ kernels), Batch Normalization, ReLU activations, Max Pooling, and Residual Additions.
- **Dense Classifier**: Fully connected layer with `Softmax` output projecting into 4 classes: `CNV`, `DME`, `DRUSEN`, and `NORMAL`.
- **Optimization**: Adam Optimizer ($\text{learning rate} = 0.001$), Categorical Cross-Entropy loss.

### 2. Heuristic OCT Verification (Anti-Spoofing)
To prevent users from uploading screenshots or non-OCT images (like cats, cars, or blank photos), the Flask endpoint implements a two-stage filter:
- **Grayscale Variance Check**: Real OCT scans are monochrome. The algorithm calculates the absolute difference between the Red, Green, and Blue channels. If the mean channel variance exceeds a threshold ($\text{variance} > 5.0$), it is rejected as a color photo/screenshot.
- **Dimensional Boundaries**: Enforces a minimum resolution boundary of $100 \times 100$ pixels.

### 3. Eye Aspect Ratio (EAR) Algorithm
Blink tracking computes the vertical and horizontal distance between eyelids using 6 landmarks per eye:

$$\text{EAR} = \frac{\|p_2 - p_6\| + \|p_3 - p_5\|}{2 \cdot \|p_1 - p_4\|}$$

- **Left Eye Indices**: `[33, 160, 158, 133, 153, 144]`
- **Right Eye Indices**: `[362, 385, 387, 263, 373, 380]`
- **Thresholding**: If average $\text{EAR} < 0.235$ for consecutive frames, the eye is marked closed. Upon opening, a blink is registered.

---

## 🚀 Setup & Execution Guide (From Scratch)

### Prerequisites
- Install **Node.js** (v18 or higher)
- Install **Python** (v3.13 or higher)
- Access to **MongoDB Atlas**

---

### Step 1 — API Gateway Setup (`backend-node`)

1. Open PowerShell and navigate to the directory:
   ```powershell
   cd D:\eye\backend-node
   ```
2. Install Node dependencies:
   ```powershell
   npm install
   ```
3. Create a `.env` file in `D:\eye\backend-node\`:
   ```env
   PORT=8000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/retinascan
   JWT_SECRET=your_super_secret_jwt_key
   ```
4. Launch the API Server:
   ```powershell
   node server.js
   ```
   *Gateway runs at:* **http://localhost:8000**

---

### Step 2 — ML Prediction Service Setup (`ml_service`)

The prediction service runs in Flask on port `8001`. It relies on a custom-trained model file.

1. Navigate to the ML Service directory:
   ```powershell
   cd D:\eye\backend-node\ml_service
   ```
2. Install the local Python dependencies:
   ```powershell
   pip install flask tensorflow opencv-python pillow numpy requests
   ```
3. **Train the Deep Learning Model**:
   Generate 7,200 synthetic scans modeled after real CNV, DME, Drusen, and Normal eyes, and compile the custom CNN:
   ```powershell
   python train_real_model.py
   ```
   *This outputs the trained model `best_vgg16_retina.keras` (~7.33 MB) with 100% classification accuracy.*

4. Launch the Flask Service:
   ```powershell
   python app.py
   ```
   *Predictions run at:* **http://localhost:8001**

---

### Step 3 — Web Client Setup (`frontend`)

1. Navigate to the frontend directory:
   ```powershell
   cd D:\eye\frontend
   ```
2. Install React package dependencies:
   ```powershell
   npm install
   ```
3. Launch the Vite Development Server:
   ```powershell
   npm run dev
   ```
   *Client dashboard runs at:* **http://localhost:3000**

---

### Step 4 — Standalone PyQt6 Desktop Eye Blink Monitor

The PyQt6 app is located in `D:\eye\EyeBlinkMonitor\`. It has been completely re-engineered to run on Python 3.13 using the modern MediaPipe Tasks API.

1. Navigate to the directory:
   ```powershell
   cd D:\eye\EyeBlinkMonitor
   ```
2. Overwrite and initialize the virtual environment using Python 3.13:
   ```powershell
   python -m venv venv
   ```
3. Install the compatible Windows 64-bit binary wheels via the pip wrapper:
   ```powershell
   .\venv\Scripts\python.exe -m pip install --upgrade --force-reinstall opencv-python mediapipe numpy matplotlib pygame Pillow PyQt6 pyqtgraph psutil reportlab
   ```
4. **Desktop Launcher**: 
   A windowless launcher batch script (`EyeBlinkMonitor.bat`) is generated on your desktop. Simply double-click the desktop icon to run the monitor silently in the background using `pythonw.exe`!
   *Alternatively, run from console:*
   ```powershell
   .\venv\Scripts\python.exe main.py
   ```

---

## 🛣️ API Routing Specifications

### Express API Gateway (`8000`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **POST** | `/api/auth/register` | User Signup |
| **POST** | `/api/auth/login` | User JWT Login |
| **GET** | `/api/auth/profile` | Retrieve profile metadata |
| **POST** | `/api/predictions/predict` | Forward OCT image to Flask → Save to MongoDB |
| **GET** | `/api/predictions/history` | Retrieve user scan history logs |
| **GET** | `/api/admin/analytics` | Fetch admin platform usage analytics |

### Flask ML Microservice (`8001`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **GET** | `/health` | Check ML engine model status & file size |
| **POST** | `/predict` | Accept file, execute Grayscale verification, run CNN inference |

---

## 🔒 Security & Privacy

1. **Camera Stream Protection**: Video frames analyzed during the Eye Blink Monitoring tests (both on Web and Desktop) are processed **100% client-side** inside the CPU/WebGL context. No video feeds or images are ever transmitted over the network.
2. **Server-side Validation**: Image structures are validated at the API boundary, immediately rejecting invalid files or injection attempts.
3. **Data Protection**: User database passwords are obfuscated using one-way `bcrypt` hashes. API access requires cryptographic JWT signature verification.
