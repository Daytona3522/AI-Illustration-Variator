import React, { useState, useCallback, useRef } from 'react';
import { OriginalImage, Variation } from './types';
import { generateImageVariation } from './services/geminiService';
import Loader from './components/Loader';
import { PlusIcon, TrashIcon, UploadIcon, SparklesIcon, XCircleIcon, DownloadIcon } from './components/icons';

const App: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<OriginalImage | null>(null);
  const [prompts, setPrompts] = useState<string[]>(['Make it pop art style', 'Add a futuristic helmet']);
  const [variations, setVariations] = useState<Variation[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<Variation | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please upload a valid image file (PNG, JPG, etc.).');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        setOriginalImage({
          file: file,
          base64: base64String,
          mimeType: file.type,
        });
        setError(null);
        setVariations([]);
      };
      reader.onerror = () => {
        setError("Failed to read the image file.");
      }
      reader.readAsDataURL(file);
    }
  };

  const removeOriginalImage = () => {
    setOriginalImage(null);
    if(fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };

  const updatePrompt = (index: number, value: string) => {
    const newPrompts = [...prompts];
    newPrompts[index] = value;
    setPrompts(newPrompts);
  };

  const addPrompt = () => {
    setPrompts([...prompts, '']);
  };

  const removePrompt = (index: number) => {
    setPrompts(prompts.filter((_, i) => i !== index));
  };

  const handleGenerateVariations = useCallback(async () => {
    if (!originalImage) {
      setError("Please upload an image first.");
      return;
    }

    const validPrompts = prompts.filter(p => p.trim() !== '');
    if (validPrompts.length === 0) {
        setError("Please add at least one modification prompt.");
        return;
    }

    setIsLoading(true);
    setError(null);
    setVariations([]);
    
    try {
      const variationPromises = validPrompts.map((prompt, index) => {
        setLoadingMessage(`Generating variation ${index + 1} of ${validPrompts.length}: "${prompt}"`);
        return generateImageVariation(originalImage.base64, originalImage.mimeType, prompt)
          .then(imageUrlBase64 => ({
            id: `${Date.now()}-${index}`,
            prompt: prompt,
            imageUrl: `data:image/png;base64,${imageUrlBase64}`,
          }));
      });

      const results = await Promise.all(variationPromises);
      setVariations(results);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'An unexpected error occurred during generation.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, [originalImage, prompts]);

  const handleDownload = (imageUrl: string, prompt: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    const fileName = `variation-${prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}.png`;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-base-100 text-text-primary font-sans">
      <main className="p-4 md:p-8">
        <header className="text-center mb-8 md:mb-12">
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-brand-primary to-brand-secondary text-transparent bg-clip-text">
            AI Illustration Variator
          </h1>
          <p className="text-text-secondary mt-2 text-lg">Upload an image, describe your changes, and let AI do the magic.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Controls Panel */}
          <div className="bg-base-200 p-6 rounded-2xl shadow-lg border border-base-300 flex flex-col space-y-6">
            <div>
              <h2 className="text-2xl font-semibold mb-3">1. Upload Your Image</h2>
              <div 
                className="relative border-2 border-dashed border-base-300 rounded-lg p-6 text-center cursor-pointer hover:border-brand-primary transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
                {originalImage ? (
                  <>
                    <img src={`data:${originalImage.mimeType};base64,${originalImage.base64}`} alt="Preview" className="mx-auto max-h-48 rounded-md" />
                    <button 
                      onClick={(e) => { e.stopPropagation(); removeOriginalImage(); }} 
                      className="absolute top-2 right-2 p-1 bg-red-600/80 hover:bg-red-500 rounded-full text-white transition-colors"
                      aria-label="Remove image"
                    >
                      <XCircleIcon className="h-6 w-6" />
                    </button>
                    <p className="text-sm text-text-secondary mt-2 truncate">{originalImage.file.name}</p>
                  </>
                ) : (
                  <div className="flex flex-col items-center text-text-secondary">
                    <UploadIcon className="h-10 w-10 mb-2" />
                    <p className="font-semibold">Click to upload</p>
                    <p className="text-sm">PNG, JPG, WEBP, etc.</p>
                  </div>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-semibold mb-3">2. Describe Variations</h2>
              <div className="space-y-3">
                {prompts.map((prompt, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={prompt}
                      onChange={(e) => updatePrompt(index, e.target.value)}
                      placeholder={`e.g., Change background to a starry night`}
                      className="flex-grow bg-base-300 border border-base-300 text-text-primary text-sm rounded-lg focus:ring-brand-primary focus:border-brand-primary block w-full p-2.5"
                    />
                    <button 
                      onClick={() => removePrompt(index)}
                      className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/50 rounded-md transition-colors"
                      disabled={prompts.length <= 1}
                      aria-label="Remove prompt"
                    >
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
              <button 
                onClick={addPrompt}
                className="mt-4 flex items-center justify-center w-full text-sm font-medium text-brand-primary hover:text-white border border-brand-primary hover:bg-brand-primary focus:ring-4 focus:outline-none focus:ring-brand-primary/50 rounded-lg px-5 py-2.5 text-center transition-colors"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                Add Another Prompt
              </button>
            </div>
            
            <div className="!mt-auto pt-6">
              <button
                onClick={handleGenerateVariations}
                disabled={isLoading || !originalImage}
                className="w-full flex items-center justify-center text-white bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-brand-primary/90 hover:to-brand-secondary/90 focus:ring-4 focus:outline-none focus:ring-purple-300 font-medium rounded-lg text-lg px-5 py-3 text-center disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105"
              >
                 <SparklesIcon className="h-6 w-6 mr-2"/>
                {isLoading ? 'Generating...' : 'Generate Variations'}
              </button>
            </div>
          </div>

          {/* Results Panel */}
          <div className="bg-base-200 p-6 rounded-2xl shadow-lg border border-base-300 min-h-[60vh] flex flex-col">
            <h2 className="text-2xl font-semibold mb-4 text-center lg:text-left">3. Your Generated Variations</h2>
            <div className="flex-grow rounded-lg bg-base-100 p-4 border border-base-300/50">
              {isLoading && <Loader message={loadingMessage} />}
              {error && <div className="text-red-400 bg-red-900/50 p-4 rounded-lg text-center">{error}</div>}
              {!isLoading && !error && variations.length === 0 && (
                 <div className="h-full flex flex-col items-center justify-center text-text-secondary text-center">
                    <SparklesIcon className="h-16 w-16 mb-4 opacity-30" />
                    <p className="text-xl font-medium">Variations will appear here</p>
                    <p className="text-sm">Upload an image and add some prompts to get started!</p>
                </div>
              )}
              {!isLoading && variations.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {variations.map((variation) => (
                    <div key={variation.id} className="bg-base-300 rounded-lg overflow-hidden shadow-md group">
                      <img 
                        src={variation.imageUrl} 
                        alt={variation.prompt} 
                        className="w-full h-auto object-cover cursor-pointer transition-transform group-hover:scale-105"
                        onClick={() => setFullscreenImage(variation)}
                      />
                      <div className="p-3 flex justify-between items-center">
                        <p className="text-sm text-text-secondary italic flex-1 mr-2 truncate">"{variation.prompt}"</p>
                        <button
                          onClick={() => handleDownload(variation.imageUrl, variation.prompt)}
                          className="p-2 text-text-secondary hover:text-text-primary hover:bg-base-100/50 rounded-md transition-colors"
                          aria-label="Download image"
                        >
                          <DownloadIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {fullscreenImage && (
        <div 
            className="fixed inset-0 bg-black bg-opacity-80 z-50 flex justify-center items-center p-4 cursor-zoom-out"
            onClick={() => setFullscreenImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen image view"
        >
            <div 
              className="relative max-w-4xl max-h-[90vh] bg-base-200 p-4 rounded-lg shadow-2xl cursor-default" 
              onClick={(e) => e.stopPropagation()}
            >
                <img src={fullscreenImage.imageUrl} alt={fullscreenImage.prompt} className="w-auto h-auto max-w-full max-h-[80vh] object-contain rounded-md" />
                <p className="text-center text-text-secondary mt-3 italic">"{fullscreenImage.prompt}"</p>
                <button 
                    onClick={() => setFullscreenImage(null)}
                    className="absolute top-[-15px] right-[-15px] bg-red-600 hover:bg-red-500 text-white rounded-full p-1.5 shadow-lg transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-base-100 focus:ring-red-500"
                    aria-label="Close fullscreen view"
                >
                    <XCircleIcon className="h-8 w-8" />
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default App;