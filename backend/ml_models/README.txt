# Place your trained model file here:
#
#   best_vgg16_retina.keras
#
# The backend will load it automatically on first prediction request.
# Until the file is placed, the system returns mock (random) predictions
# so the frontend remains fully functional for testing.
#
# Model specs:
#   Input  : (256, 256, 3)
#   Preprocessing: tf.keras.applications.vgg16.preprocess_input
#   Output : Softmax(4) → [CNV, DME, DRUSEN, NORMAL]
