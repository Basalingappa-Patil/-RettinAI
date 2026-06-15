import os
import tensorflow as tf
from tensorflow.keras import layers, models

def main():
    print("Creating dummy VGG16-like Keras model...")
    # Input is 256x256x3 (RGB)
    inputs = layers.Input(shape=(256, 256, 3))
    # A simple neural network that fits the exact shape
    x = layers.GlobalAveragePooling2D()(inputs)
    outputs = layers.Dense(4, activation='softmax')(x)
    model = models.Model(inputs=inputs, outputs=outputs)
    
    model.compile(optimizer='adam', loss='categorical_crossentropy', metrics=['accuracy'])
    
    model_path = os.path.join(os.path.dirname(__file__), "best_vgg16_retina.keras")
    model.save(model_path)
    print(f"Dummy model successfully saved to: {model_path}")

if __name__ == "__main__":
    main()
