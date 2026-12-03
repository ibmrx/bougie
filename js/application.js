/**
 * AdmissionConReda - Application Form Handler
 */

// Global state
let currentStep = 1;
let totalSteps = 5;
let selectedFiles = {};
let paymentStatus = null;
let selectedPaymentMethod = null;
let applicationData = {};
let signatureData = null;
let canvas, ctx, drawing = false;
let uploadResults = {};

// ==================== SHEETDB API ====================
const SHEETDB_URL = 'https://sheetdb.io/api/v1/bfop7u9vgn5lp';

async function saveToSheet(application) {
    try {
        const response = await fetch(SHEETDB_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(application)
        });
        const result = await response.json();
        console.log('Saved to Google Sheet:', result);
        return result;
    } catch (error) {
        console.error('SheetDB save error:', error);
        throw error;
    }
}

async function loadFromSheet() {
    const response = await fetch(SHEETDB_URL);
    const data = await response.json();
    return data;
}

async function updateSheetRow(rowId, updates) {
    const response = await fetch(`${SHEETDB_URL}/id/${rowId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
    });
    return response.json();
}

async function deleteSheetRow(rowId) {
    const response = await fetch(`${SHEETDB_URL}/id/${rowId}`, {
        method: 'DELETE'
    });
    return response.json();
}

// ==================== CLOUDINARY API ====================
const CLOUDINARY_CLOUD_NAME = 'dtqokf3fl';
const CLOUDINARY_UPLOAD_PRESET = 'bougie_uploads';

async function uploadToCloudinary(file, documentType) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/upload`,
        {
            method: 'POST',
            body: formData
        }
    );

    const data = await response.json();
    if (!response.ok || !data.secure_url) {
        throw new Error(data.error?.message || `Failed to upload ${documentType}`);
    }
    return data.secure_url;
}

async function uploadAllDocumentsToCloudinary(applicationNumber) {
    const results = {};

    for (const [docId, file] of Object.entries(selectedFiles)) {
        try {
            const url = await uploadToCloudinary(file, docId);
            results[docId] = url;
            console.log(`Uploaded ${docId} for ${applicationNumber}: ${url}`);
        } catch (error) {
            console.error(`Failed to upload ${docId}:`, error);
            results[docId] = { error: error.message };
        }
    }

    const receiptFile = document.getElementById('receiptFile')?.files?.[0];
    if (receiptFile && paymentStatus === 'paid') {
        try {
            const url = await uploadToCloudinary(receiptFile, 'payment_receipt');
            results['payment_receipt'] = url;
        } catch (error) {
            results['payment_receipt'] = { error: error.message };
        }
    }

    return results;
}

// ==================== DOCUMENT REQUIREMENTS ====================
const DOCUMENT_REQUIREMENTS = {
    italy: {
        bachelor: [
            { id: 'passport', name: 'Passport', required: true },
            { id: 'photo', name: 'ID Photo', required: true },
            { id: 'cv', name: 'CV', required: true },
            { id: 'bacCertOriginal', name: 'Baccalaureate Certificate (certified original)', required: true },
            { id: 'bacCertTranslated', name: 'Baccalaureate Certificate (certified translated)', required: true },
            { id: 'bacTranscriptOriginal', name: 'Baccalaureate Transcript (certified original)', required: true },
            { id: 'bacTranscriptTranslated', name: 'Baccalaureate Transcript (certified translated)', required: true },
            { id: 'englishProof', name: 'English Proof (IELTS/TOEFL)', required: true }
        ],
        master: [
            { id: 'passport', name: 'Passport', required: true },
            { id: 'photo', name: 'ID Photo', required: true },
            { id: 'cv', name: 'CV', required: true },
            { id: 'bacCertOriginal', name: 'Baccalaureate Certificate (certified original)', required: true },
            { id: 'bacCertTranslated', name: 'Baccalaureate Certificate (certified translated)', required: true },
            { id: 'bacTranscriptOriginal', name: 'Baccalaureate Transcript (certified original)', required: true },
            { id: 'bacTranscriptTranslated', name: 'Baccalaureate Transcript (certified translated)', required: true },
            { id: 'bachelorCertOriginal', name: 'Bachelor Certificate (certified original)', required: true },
            { id: 'bachelorCertTranslated', name: 'Bachelor Certificate (certified translated)', required: true },
            { id: 'bachelorTranscriptOriginal', name: 'Bachelor Transcript - 3 years (certified original)', required: true },
            { id: 'bachelorTranscriptTranslated', name: 'Bachelor Transcript - 3 years (certified translated)', required: true },
            { id: 'englishProof', name: 'English Proof (IELTS/EnglishScore)', required: true }
        ]
    },
    campus: {
        bachelor: [
            { id: 'passport', name: 'Passport', required: true },
            { id: 'photo', name: 'ID Photo', required: true },
            { id: 'cv', name: 'CV (French)', required: true },
            { id: 'bacCertOriginal', name: 'Baccalaureate Certificate (original)', required: true },
            { id: 'bacCertTranslated', name: 'Baccalaureate Certificate (French translation)', required: true },
            { id: 'bacTranscriptOriginal', name: 'Baccalaureate Transcript (original)', required: true },
            { id: 'bacTranscriptTranslated', name: 'Baccalaureate Transcript (French translation)', required: true },
            { id: 'tcfResults', name: 'TCF Test Results', required: true }
        ],
        master: [
            { id: 'passport', name: 'Passport', required: true },
            { id: 'photo', name: 'ID Photo', required: true },
            { id: 'cv', name: 'CV (French)', required: true },
            { id: 'bacCertOriginal', name: 'Baccalaureate Certificate (original)', required: true },
            { id: 'bacCertTranslated', name: 'Baccalaureate Certificate (French translation)', required: true },
            { id: 'bacTranscriptOriginal', name: 'Baccalaureate Transcript (original)', required: true },
            { id: 'bacTranscriptTranslated', name: 'Baccalaureate Transcript (French translation)', required: true },
            { id: 'bachelorCertOriginal', name: 'Bachelor Certificate (original)', required: true },
            { id: 'bachelorCertTranslated', name: 'Bachelor Certificate (French translation)', required: true },
            { id: 'bachelorTranscriptOriginal', name: 'Bachelor Transcript - 3 years (original)', required: true },
            { id: 'bachelorTranscriptTranslated', name: 'Bachelor Transcript - 3 years (French translation)', required: true },
            { id: 'tcfResults', name: 'TCF Test Results', required: true }
        ]
    }
};

// File validation
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

// ==================== HELPERS ====================
function showError(message) {
    alert(message);
}

// ==================== EMAILJS EMAIL FUNCTION ====================
async function sendConfirmationEmail(application, appNumber, deadline) {
    const destinationName = application.destination === 'italy' ? 'Italy' : 'France';

    const templateParams = {
        to_email: application.email,
        reply_to: application.email,
        subject: 'Application Confirmation - AdmissionConReda',
        firstName: application.first_name,
        lastName: application.last_name,
        applicationNumber: appNumber,
        applicationStatus: 'Pending Review',
        destination: destinationName,
        yearOfStudies: application.year_of_study,
        submissionDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        paymentStatus: application.payment_status === 'paid' ? 'Paid (Pending Verification)' : 'Pending',
        paymentDeadline: deadline.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        statusCheckUrl: 'https://bougie-five.vercel.app/status.html',
        currentYear: new Date().getFullYear()
    };

    try {
        const response = await emailjs.send('service_rbx0k6d', 'template_m4pm26p', templateParams);
        console.log('Confirmation email sent:', response);
        return true;
    } catch (error) {
        console.error('Email failed:', error);
        return false;
    }
}

// ==================== FORM FUNCTIONS ====================
function initApplicationForm(destination = 'italy') {
    applicationData.destination = destination;
    applicationData.documentRequirements = DOCUMENT_REQUIREMENTS[destination] || DOCUMENT_REQUIREMENTS.italy;

    setupStepNavigation();
    setupFormListeners();
    setupDocumentUploads();
    setupPaymentHandlers();
    initSignatureCanvas();
    setupPrivacyPolicyModal();
    loadDestinationContent(destination);
    createUploadSection('bachelorDocs', applicationData.documentRequirements.bachelor);
    validateStep1();
    setupSuccessModal();

    const startBtn = document.getElementById('startBtn');
    if (startBtn) {
        startBtn.addEventListener('click', () => {
            if (validateStep1()) {
                currentStep = 2;
                updateStepDisplay();
            }
        });
    }

    const submitBtn = document.getElementById('submitBtn');
    if (submitBtn) {
        submitBtn.addEventListener('click', submitApplication);
    }

    updateStepDisplay();
}

function setupSuccessModal() {
    const successModal = document.getElementById('successModal');
    const successOkBtn = document.getElementById('successOkBtn');

    if (successOkBtn && successModal) {
        successOkBtn.addEventListener('click', () => {
            successModal.style.display = 'none';
            window.location.href = 'index.html';
        });
    }
}

function setupPrivacyPolicyModal() {
    const viewContract = document.getElementById('viewContract');
    const contractModal = document.getElementById('contractModal');
    const closeModalBtn = document.getElementById('closeContractBtn');
    const acceptContractBtn = document.getElementById('acceptContractBtn');

    if (viewContract && contractModal) {
        viewContract.addEventListener('click', (e) => {
            e.preventDefault();
            contractModal.style.display = 'flex';
        });
    }

    if (closeModalBtn && contractModal) {
        closeModalBtn.addEventListener('click', () => {
            contractModal.style.display = 'none';
        });
    }

    if (acceptContractBtn && contractModal) {
        acceptContractBtn.addEventListener('click', () => {
            contractModal.style.display = 'none';
        });
    }

    if (contractModal) {
        contractModal.addEventListener('click', (e) => {
            if (e.target === contractModal) {
                contractModal.style.display = 'none';
            }
        });
    }
}

function createUploadSection(containerId, docs) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    docs.forEach(doc => {
        const div = document.createElement('div');
        div.className = 'form-group';
        div.innerHTML = `
            <label>${doc.name} <span class="required">*</span></label>
            <div class="file-upload" data-id="${doc.id}">
                <i class="fas fa-cloud-upload-alt"></i>
                <p>Click to upload</p>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" style="display:none">
            </div>
            <div class="file-list" id="list-${doc.id}"></div>
        `;
        container.appendChild(div);
    });
    attachUploadHandlers();
}

function initSignatureCanvas() {
    canvas = document.getElementById('signatureCanvas');
    if (!canvas) return;

    ctx = canvas.getContext('2d');

    function resizeCanvas() {
        const container = canvas.parentElement;
        const width = Math.max(200, container.clientWidth - 32);
        canvas.width = width;
        canvas.height = 150;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, 150);
        ctx.strokeStyle = '#2c2b28';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        if (signatureData) {
            const img = new Image();
            img.onload = () => ctx.drawImage(img, 0, 0);
            img.src = signatureData;
        }
    }

    function getCoordinates(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    }

    function startDrawing(e) {
        drawing = true;
        const pos = getCoordinates(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
    }

    function draw(e) {
        if (!drawing) return;
        e.preventDefault();
        const pos = getCoordinates(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    }

    function stopDrawing() {
        if (!drawing) return;
        drawing = false;
        signatureData = canvas.toDataURL();
    }

    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseleave', stopDrawing);
    canvas.addEventListener('touchstart', startDrawing, { passive: false });
    canvas.addEventListener('touchmove', draw, { passive: false });
    canvas.addEventListener('touchend', stopDrawing);
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const clearBtn = document.getElementById('clearSignature');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            signatureData = null;
        });
    }
}

function setupStepNavigation() {
    const nextButtons = document.querySelectorAll('.nextBtn');
    const prevButtons = document.querySelectorAll('.prevBtn');

    nextButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            if (validateCurrentStep()) {
                saveCurrentStepData();
                if (currentStep < totalSteps) {
                    currentStep++;
                    updateStepDisplay();
                }
            }
        });
    });

    prevButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            if (currentStep > 1) {
                currentStep--;
                updateStepDisplay();
            }
        });
    });
}

function validateCurrentStep() {
    switch (currentStep) {
        case 1: return validateStep1();
        case 2: return validateStep2();
        case 3: return validateStep3();
        case 4: return validateStep4();
        case 5: return validateStep5();
        default: return true;
    }
}

function validateStep1() {
    const confirmCertified = document.getElementById('confirmCertified');
    const confirmFinal = document.getElementById('confirmFinal');
    const startBtn = document.getElementById('startBtn');

    let isValid = true;

    if (confirmCertified && confirmFinal) {
        isValid = confirmCertified.checked && confirmFinal.checked;

        if (applicationData.destination === 'campus') {
            const confirmTcf = document.getElementById('confirmTcf');
            if (confirmTcf) {
                isValid = isValid && confirmTcf.checked;
            }
        }
    }

    if (startBtn) {
        startBtn.disabled = !isValid;
    }

    return isValid;
}

function validateStep2() {
    const fields = ['firstName', 'lastName', 'birthDate', 'bacDate', 'phone', 'email', 'courses'];
    let isValid = true;
    let firstInvalid = null;

    for (const fieldId of fields) {
        const field = document.getElementById(fieldId);
        if (field && !field.value.trim()) {
            isValid = false;
            if (!firstInvalid) firstInvalid = field;
            field.classList.add('input-error');
        } else if (field) {
            field.classList.remove('input-error');
        }
    }

    const degreeField = document.getElementById('degree');
    if (degreeField && !degreeField.value.trim()) {
        isValid = false;
        if (!firstInvalid) firstInvalid = degreeField;
        degreeField.classList.add('input-error');
    } else if (degreeField) {
        degreeField.classList.remove('input-error');
    }

    const emailField = document.getElementById('email');
    if (emailField && emailField.value.trim()) {
        const email = emailField.value.trim();
        const emailRegex = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
        if (!emailRegex.test(email)) {
            isValid = false;
            emailField.classList.add('input-error');
            showError('Please enter a valid email address.');
            return false;
        }
    }

    if (applicationData.destination === 'campus') {
        const tcfStatus = document.getElementById('tcfStatus');
        if (tcfStatus && !tcfStatus.value) {
            isValid = false;
            tcfStatus.classList.add('input-error');
            showError('Please select your TCF test status.');
            return false;
        } else if (tcfStatus) {
            tcfStatus.classList.remove('input-error');
        }
    }

    if (!isValid) {
        showError('Please fill all required fields.');
        if (firstInvalid) firstInvalid.focus();
    }

    return isValid;
}

function validateStep3() {
    const degree = document.getElementById('degree')?.value || 'Bachelor';
    const docList = applicationData.documentRequirements[degree === 'Master' ? 'master' : 'bachelor'];
    const missingDocs = [];

    for (const doc of docList) {
        if (doc.required && !selectedFiles[doc.id]) {
            missingDocs.push(doc.name);
        }
    }

    if (missingDocs.length > 0) {
        showError(`Please upload the following required documents:\n${missingDocs.join('\n')}`);
        return false;
    }

    return true;
}

function validateStep4() {
    const paymentOptions = document.querySelectorAll('.payment-option');
    if (!selectedPaymentMethod && paymentOptions.length === 1) {
        selectedPaymentMethod = paymentOptions[0].getAttribute('data-payment') || 'stripe';
    }

    if (!selectedPaymentMethod) {
        showError('Please select a payment method.');
        return false;
    }

    if (paymentStatus === 'paid' && !applicationData.receiptUrl) {
        showError('Please upload your payment receipt.');
        return false;
    }

    return true;
}

function validateStep5() {
    const privacyChecked = document.getElementById('privacyPolicy');
    if (!privacyChecked || !privacyChecked.checked) {
        showError('Please read and agree to the Privacy Policy and Contract.');
        return false;
    }

    if (!signatureData) {
        showError('Please provide your digital signature by drawing in the signature area.');
        return false;
    }

    return true;
}

function saveCurrentStepData() {
    if (currentStep === 2) {
        applicationData.firstName = document.getElementById('firstName')?.value.trim();
        applicationData.lastName = document.getElementById('lastName')?.value.trim();
        applicationData.birthDate = document.getElementById('birthDate')?.value;
        applicationData.bacDate = document.getElementById('bacDate')?.value;
        applicationData.phone = document.getElementById('phone')?.value.trim();
        applicationData.email = document.getElementById('email')?.value.trim();
        applicationData.yearOfStudies = document.getElementById('degree')?.value || 'Bachelor';
        applicationData.courses = document.getElementById('courses')?.value.trim();

        if (applicationData.destination === 'campus') {
            applicationData.tcfStatus = document.getElementById('tcfStatus')?.value;
        }
    }
}

function updateStepDisplay() {
    const steps = [null, 'step1', 'step2', 'step3', 'step4', 'step5'];

    for (let i = 1; i <= totalSteps; i++) {
        const stepElement = document.querySelector(`.step[data-step="${i}"]`);
        const formElement = document.getElementById(steps[i]);

        if (i === currentStep) {
            if (stepElement) {
                stepElement.classList.add('active');
                stepElement.classList.remove('completed');
            }
            if (formElement) formElement.classList.remove('hidden');
        } else if (i < currentStep) {
            if (stepElement) {
                stepElement.classList.add('completed');
                stepElement.classList.remove('active');
            }
            if (formElement) formElement.classList.add('hidden');
        } else {
            if (stepElement) {
                stepElement.classList.remove('active', 'completed');
            }
            if (formElement) formElement.classList.add('hidden');
        }
    }

    const container = document.querySelector('.container');
    if (container) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setupFormListeners() {
    const applyingDegree = document.getElementById('degree');
    if (applyingDegree) {
        applyingDegree.addEventListener('change', () => {
            updateDocumentRequirements();
        });
    }

    const confirmCertified = document.getElementById('confirmCertified');
    const confirmFinal = document.getElementById('confirmFinal');
    const confirmTcf = document.getElementById('confirmTcf');

    if (confirmCertified) confirmCertified.addEventListener('change', validateStep1);
    if (confirmFinal) confirmFinal.addEventListener('change', validateStep1);
    if (confirmTcf) confirmTcf.addEventListener('change', validateStep1);

    const privacyPolicy = document.getElementById('privacyPolicy');
    const submitBtn = document.getElementById('submitBtn');
    if (privacyPolicy && submitBtn) {
        submitBtn.disabled = !privacyPolicy.checked;
        privacyPolicy.addEventListener('change', (e) => {
            submitBtn.disabled = !e.target.checked;
        });
    }

    const inputs = document.querySelectorAll('input, select, textarea');
    inputs.forEach(input => {
        input.addEventListener('input', () => {
            input.classList.remove('input-error');
        });
    });
}

function updateDocumentRequirements() {
    const applyingDegree = document.getElementById('degree')?.value;
    const bachelorDiv = document.getElementById('bachelorDocs');
    const masterDiv = document.getElementById('masterDocs');

    if (bachelorDiv) bachelorDiv.innerHTML = '';
    if (masterDiv) masterDiv.innerHTML = '';

    if (applyingDegree === 'Master') {
        if (bachelorDiv) bachelorDiv.classList.add('hidden');
        if (masterDiv) {
            masterDiv.classList.remove('hidden');
            const masterDocsList = applicationData.documentRequirements.master;
            createUploadSection('masterDocs', masterDocsList);
        }
    } else {
        if (masterDiv) masterDiv.classList.add('hidden');
        if (bachelorDiv) {
            bachelorDiv.classList.remove('hidden');
            const bachelorDocsList = applicationData.documentRequirements.bachelor;
            createUploadSection('bachelorDocs', bachelorDocsList);
        }
    }
}

function setupDocumentUploads() {
    attachUploadHandlers();
}

function handleFileInputChange(e) {
    const input = e.target;
    const docId = input.getAttribute('data-id');
    const upload = input.closest('.file-upload');
    const file = input.files?.[0];
    if (!file || !docId || !upload) return;

    if (!validateFile(file)) {
        input.value = '';
        return;
    }

    selectedFiles[docId] = file;

    const fileList = upload.nextElementSibling;
    if (fileList && fileList.classList.contains('file-list')) {
        fileList.innerHTML = `<div class="file-item"><span><i class="fas fa-file"></i> ${file.name.substring(0, 30)}</span><button type="button" onclick="removeDocument('${docId}', this)"><i class="fas fa-trash"></i></button></div>`;
    }

    upload.innerHTML = `<i class="fas fa-check-circle"></i><p>File ready: ${file.name.substring(0, 25)}</p><input type="file" data-id="${docId}" accept=".pdf,.jpg,.jpeg,.png" style="display:none">`;
    const newInput = upload.querySelector('input[type="file"]');
    if (newInput) {
        newInput.addEventListener('change', handleFileInputChange);
    }
}

function attachUploadHandlers() {
    document.querySelectorAll('.file-upload').forEach(upload => {
        const docId = upload.getAttribute('data-id');
        const input = upload.querySelector('input[type="file"]');

        if (input && docId) {
            input.setAttribute('data-id', docId);
            if (!input.hasAttribute('data-attached')) {
                input.setAttribute('data-attached', 'true');
                input.addEventListener('change', handleFileInputChange);
            }
        }

        if (!upload.hasAttribute('data-click-attached')) {
            upload.setAttribute('data-click-attached', 'true');
            upload.addEventListener('click', (e) => {
                const currentInput = upload.querySelector('input[type="file"]');
                if (currentInput && e.target !== currentInput) {
                    currentInput.click();
                }
            });
        }
    });
}

window.removeDocument = function (docId, button) {
    delete selectedFiles[docId];
    const fileItem = button.closest('.file-item');
    if (fileItem) fileItem.remove();

    const upload = document.querySelector(`.file-upload[data-id="${docId}"]`);
    if (upload) {
        upload.innerHTML = `<i class="fas fa-cloud-upload-alt"></i><p>Click to upload</p><input type="file" data-id="${docId}" accept=".pdf,.jpg,.jpeg,.png" style="display:none">`;
        const newInput = upload.querySelector('input[type="file"]');
        if (newInput) {
            newInput.setAttribute('data-attached', 'true');
            newInput.addEventListener('change', handleFileInputChange);
        }
        const fileList = upload.nextElementSibling;
        if (fileList) fileList.innerHTML = '';
    }
};

function validateFile(file) {
    if (file.size > MAX_FILE_SIZE) {
        showError(`File "${file.name}" exceeds 5MB limit.`);
        return false;
    }

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        showError(`File "${file.name}" is not allowed. Please upload PDF, JPG, or PNG files.`);
        return false;
    }

    return true;
}

function setupPaymentHandlers() {
    const paymentOptions = document.querySelectorAll('.payment-option');
    const payNowBtn = document.getElementById('payNowBtn');
    const payLaterBtn = document.getElementById('payLaterBtn');
    const receiptUpload = document.getElementById('receiptUpload');
    const paymentNextBtn = document.getElementById('paymentNextBtn');

    // Auto-select if only one payment option exists (e.g., Stripe)
    if (paymentOptions.length === 1) {
        paymentOptions[0].classList.add('selected');
        selectedPaymentMethod = paymentOptions[0].getAttribute('data-payment') || 'stripe';
    }

    // Payment method selection
    paymentOptions.forEach(option => {
        option.addEventListener('click', () => {
            paymentOptions.forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');
            selectedPaymentMethod = option.getAttribute('data-payment');
        });
    });

    // Pay Now button - shows upload widget
    if (payNowBtn) {
        payNowBtn.addEventListener('click', () => {
            if (!selectedPaymentMethod && paymentOptions.length > 0) {
                paymentOptions[0].classList.add('selected');
                selectedPaymentMethod = paymentOptions[0].getAttribute('data-payment') || 'stripe';
            }
            paymentStatus = 'paid';
            if (receiptUpload) receiptUpload.classList.remove('hidden');
            if (paymentNextBtn) paymentNextBtn.disabled = !applicationData.receiptUrl;
        });
    }

    // Pay Later button - no upload needed
    if (payLaterBtn) {
        payLaterBtn.addEventListener('click', () => {
            if (!selectedPaymentMethod && paymentOptions.length > 0) {
                paymentOptions[0].classList.add('selected');
                selectedPaymentMethod = paymentOptions[0].getAttribute('data-payment') || 'stripe';
            }
            paymentStatus = 'pending';
            if (receiptUpload) receiptUpload.classList.add('hidden');
            if (paymentNextBtn) paymentNextBtn.disabled = false;
        });
    }

    // CLOUDINARY WIDGET FOR RECEIPT UPLOAD
    const uploadBtn = document.getElementById('uploadReceiptBtn');
    const receiptUrlInput = document.getElementById('receiptUrl');
    const receiptPreview = document.getElementById('receiptPreview');

    if (uploadBtn) {
        uploadBtn.addEventListener('click', () => {
            if (!selectedPaymentMethod && paymentOptions.length > 0) {
                paymentOptions[0].classList.add('selected');
                selectedPaymentMethod = paymentOptions[0].getAttribute('data-payment') || 'stripe';
            }

            const widget = cloudinary.createUploadWidget(
                {
                    cloudName: CLOUDINARY_CLOUD_NAME,
                    uploadPreset: CLOUDINARY_UPLOAD_PRESET,
                    sources: ['local', 'camera', 'google_drive'],
                    multiple: false,
                    maxFileSize: 5 * 1024 * 1024,
                    clientAllowedFormats: ['pdf', 'jpg', 'jpeg', 'png']
                },
                (error, result) => {
                    if (!error && result && result.event === 'success') {
                        const url = result.info.secure_url;
                        if (receiptUrlInput) receiptUrlInput.value = url;
                        applicationData.receiptUrl = url;
                        if (receiptPreview) {
                            receiptPreview.innerHTML = `
                                <div style="background: #e8f5e9; padding: 10px; border-radius: 8px; margin-top: 5px;">
                                    <i class="fas fa-check-circle" style="color: #27ae60;"></i>
                                    Receipt uploaded successfully
                                    <br>
                                    <a href="${url}" target="_blank" style="font-size: 12px;">View file</a>
                                </div>
                            `;
                        }
                        if (paymentNextBtn) paymentNextBtn.disabled = false;
                    }
                }
            );
            widget.open();
        });
    }
}

function loadDestinationContent(destination) {
    const bacLabel = document.querySelector('label[for="bacDate"]');
    if (bacLabel) {
        bacLabel.innerHTML = 'Baccalaureate Date of Completion <span class="required">*</span>';
    }

    const degreeLabel = document.querySelector('label[for="degree"]');
    if (degreeLabel) {
        degreeLabel.innerHTML = 'Applying Degree <span class="required">*</span>';
    }
}

async function submitApplication() {
    if (!validateStep5()) return;

    const appNumber = (applicationData.destination === 'italy' ? 'IT' : 'CF') +
        '-' + new Date().getFullYear() + '-' +
        Math.random().toString(36).substring(2, 8).toUpperCase();
    const now = new Date();
    const deadline = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const submitBtn = document.getElementById('submitBtn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
    }

    try {
        uploadResults = await uploadAllDocumentsToCloudinary(appNumber);

        const application = {
            id: Date.now().toString(),
            application_number: appNumber,
            first_name: document.getElementById('firstName')?.value.trim() || '',
            last_name: document.getElementById('lastName')?.value.trim() || '',
            birth_date: document.getElementById('birthDate')?.value || '',
            bac_date: document.getElementById('bacDate')?.value || '',
            email: document.getElementById('email')?.value.trim() || '',
            phone: document.getElementById('phone')?.value.trim() || '',
            year_of_study: document.getElementById('degree')?.value || 'Bachelor',
            courses: document.getElementById('courses')?.value.trim() || '',
            destination: applicationData.destination || 'italy',
            application_status: 'pending',
            payment_status: paymentStatus || 'pending',
            payment_method: selectedPaymentMethod || 'stripe',
            documents: {
                ...uploadResults,
                payment_receipt: applicationData.receiptUrl || null
            },
            signature: signatureData,
            created_at: now.toISOString(),
            payment_deadline: deadline.toISOString()
        };

        if (applicationData.destination === 'campus') {
            application.tcf_status = document.getElementById('tcfStatus')?.value;
        }

        const saveResult = await saveToSheet(application);
        console.log('Save result:', saveResult);

        await sendConfirmationEmail(application, appNumber, deadline);

        const successAppNumber = document.getElementById('successAppNumber');
        if (successAppNumber) {
            successAppNumber.innerHTML = `<strong>Application Number: ${appNumber}</strong>`;
        }

        const successModal = document.getElementById('successModal');
        if (successModal) {
            successModal.style.display = 'flex';
        }
    } catch (error) {
        console.error('Submission error:', error);
        showError('There was an error submitting your application. Please try again.');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Submit Application';
        }
    }
}
