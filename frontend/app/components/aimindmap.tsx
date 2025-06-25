'use client';
import React, { useState } from 'react';
import { Paperclip } from 'lucide-react';
import { url } from 'inspector';

const MindMapGenerator = () => {
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  };

  const handleGenerate = () => {
   
    console.log('Generating mind map for:', file || link);
  };

  const handleSave = () => {
    
    console.log('Saving as PDF');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#90e0ef] via-[#0077b6] to-[#03045e] p-4 space-y-6">
    
      <div className="absolute top-6 left-6 flex items-center gap-3 z-50">
        <img src="/logo.png" alt="SparkSpace Logo" className="w-10 h-10" />
        <h1 className="text-4xl font-bold text-black tracking-wide">SparkSpace</h1>
      </div>

      <div className="bg-white rounded-xl p-4 w-full max-w-xl shadow-md space-y-2 mt-12" >
        <input
          type="text"
          placeholder="Enter link or upload file or pdf"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none"
        />

        <div className="flex items-center justify-between">
          <label className="flex items-center space-x-2 cursor-pointer text-gray-600">
    <Paperclip className="w-4 h-4" />
    <input type="file" onChange={handleFileChange} className="hidden" />
    <span className="text-sm">Attach file or upload</span>
  </label>

          <button
            onClick={handleGenerate}
            className="bg-indigo-600 text-white px-4 py-1 rounded-full text-sm hover:bg-indigo-700"
          >
            generate
          </button>
        </div>
      </div>

      <div className="bg-cover bg-center w-full max-w-3xl h-74 flex items-center justify-center rounded-xl" style={{backgroundImage: "url('/MINDMAP.png')"}}>
      </div>

      <button
        onClick={handleSave}
        className="bg-red-500 hover:bg-red-600 text-white px-6 py-2 rounded-full"
      >
        Save as pdf
      </button>
    </div>
  );
};

export default MindMapGenerator;
