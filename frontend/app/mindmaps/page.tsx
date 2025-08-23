'use client';
import React, { useState } from 'react';
import { Paperclip } from 'lucide-react';

const MindMapGenerator = () => {
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState('');
  // ✨ CHANGED: Set a default or placeholder image initially
  const [mindMapImageUrl, setMindMapImageUrl] = useState<string | null>('/MINDMAP.png'); 
  const [isLoading, setIsLoading] = useState(false);

  // ✨ CHANGED: Clears the link when a file is chosen
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setLink(''); // Clear the link input
    }
  };

  // ✨ NEW: A dedicated handler for the link input to clear the file
  const handleLinkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLink(e.target.value);
    if (file) {
      setFile(null); // Clear the file if the user starts typing a link
    }
  };

  const handleGenerate = async () => {
    if (!file && !link) {
      alert("Please enter a link or upload a file.");
      return;
    }
    
    setIsLoading(true);
    setMindMapImageUrl(null); // Clear previous image
    console.log(link)
    const formData = new FormData();
    if (file) {
      formData.append("file", file);
    } else if (link) {
      console.log("Yes there is a link")
      formData.append("link", link);
    }
    // ✅ Use this method to see what's inside FormData
console.log("--- Checking FormData Content ---");
for (const [key, value] of formData.entries()) {
  console.log(`${key}: ${value}`);
}
    try {
      // Ensure this URL is correct for your backend
      const response = await fetch("http://localhost:8000/api/generate-mindmap", {
        method: "POST",
        body: formData,
      });
    console.log(response)
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Failed to generate mind map.");
      }

      // ✨ CHANGED: Handle the image blob directly from the API response
      const imageBlob = await response.blob();
      const imageUrl = URL.createObjectURL(imageBlob);
      setMindMapImageUrl(imageUrl);
      console.log(mindMapImageUrl)

    } catch (error) {
      console.error("Error generating mind map:", error);
      alert(`An error occurred: ${error instanceof Error ? error.message : 'Unknown error'}`);
      setMindMapImageUrl('/placeholder.png'); // Reset to placeholder on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = () => {
    if (!mindMapImageUrl || mindMapImageUrl === '/placeholder.png') {
        alert("No mind map to save!");
        return;
    }
    // Create a temporary link to trigger the download
    const link = document.createElement('a');
    link.href = mindMapImageUrl;
    link.download = 'mindmap.png'; // The default filename for the saved image
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#90e0ef] via-[#0077b6] to-[#03045e] p-4 space-y-6">
      
      <div className="absolute top-6 left-6 flex items-center gap-3 z-50">
        <img src="/logo.png" alt="SparkSpace Logo" className="w-10 h-10" />
        <h1 className="text-4xl font-bold text-white tracking-wide">SparkSpace</h1>
      </div>

      <div className="bg-white rounded-xl p-4 w-full max-w-xl shadow-md space-y-2 mt-12">
        <input
          type="text"
          placeholder="Enter a link to generate a mind map"
          value={link}
          // ✨ CHANGED: Use the new handler function
          onChange={handleLinkChange}
          className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none"
          disabled={isLoading}
        />

        <div className="flex items-center justify-between">
          <label className="flex items-center space-x-2 cursor-pointer text-gray-600 hover:text-indigo-600">
            <Paperclip className="w-4 h-4" />
            <input type="file" onChange={handleFileChange} className="hidden" disabled={isLoading} />
            {/* ✨ CHANGED: Dynamically show file name or default text */}
            <span className="text-sm truncate max-w-[200px]">
              {file ? file.name : 'or attach a file'}
            </span>
          </label>

          <button
            onClick={handleGenerate}
            className="bg-indigo-600 text-white px-6 py-2 rounded-full text-sm font-semibold hover:bg-indigo-700 disabled:bg-gray-400"
            disabled={isLoading}
          >
            {isLoading ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>

      <div className="bg-white/90 w-full max-w-4xl h-[500px] flex items-center justify-center rounded-xl shadow-lg p-4">
        {isLoading && <p className="text-gray-700">Generating your mind map, please wait...</p>}
        {mindMapImageUrl && !isLoading && (
            <img src={mindMapImageUrl} alt="Generated Mind Map" className="object-contain w-full h-full"/>
        )}
      </div>

      <button
        onClick={handleSave}
        className="bg-red-500 hover:bg-red-600 text-white px-6 py-2 rounded-full font-semibold disabled:bg-gray-400"
        disabled={!mindMapImageUrl || isLoading || mindMapImageUrl === '/placeholder.png'}
      >
        Save as PNG
      </button>
    </div>
  );
};

export default MindMapGenerator;

// 'use client';
// import React, { useState, useRef, useCallback } from 'react';
// import { Paperclip } from 'lucide-react';
// import ReactFlow, {
//   Controls,
//   Background,
//   applyNodeChanges,
//   applyEdgeChanges,
//   Node,
//   Edge,
//   OnNodesChange,
//   OnEdgesChange,
//   NodeChange,
//   EdgeChange,
// } from 'reactflow';
// import 'reactflow/dist/style.css';
// import jsPDF from 'jspdf';
// import html2canvas from 'html2canvas';

// const MindMapGenerator = () => {
//   const [file, setFile] = useState<File | null>(null);
//   const [link, setLink] = useState('');
//   const [isLoading, setIsLoading] = useState(false);
  
//   // State for React Flow nodes and edges
//   const [nodes, setNodes] = useState<Node[]>([]);
//   const [edges, setEdges] = useState<Edge[]>([]);

//   // Ref to the React Flow container for PDF export
//   const mindMapContainerRef = useRef<HTMLDivElement>(null);

//   // Handlers for node and edge changes (e.g., dragging)
//   const onNodesChange: OnNodesChange = useCallback(
//     (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)),
//     [setNodes]
//   );
//   const onEdgesChange: OnEdgesChange = useCallback(
//     (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
//     [setEdges]
//   );

//   const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     if (e.target.files && e.target.files[0]) {
//       setFile(e.target.files[0]);
//       setLink('');
//     }
//   };

//   const handleLinkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     setLink(e.target.value);
//     if (file) setFile(null);
//   };

//   const handleGenerate = async () => {
//     if (!file && !link) {
//       alert("Please provide a link or upload a file.");
//       return;
//     }
    
//     setIsLoading(true);
//     setNodes([]); // Clear previous nodes
//     setEdges([]); // Clear previous edges

//     const formData = new FormData();
//     if (file) formData.append("file", file);
//     else if (link) formData.append("link", link);

//     try {
//       const response = await fetch("http://localhost:8000/api/generate-mindmap", {
//         method: "POST",
//         body: formData,
//       });

//       if (!response.ok) {
//         const errorData = await response.json();
//         throw new Error(errorData.detail || "Failed to generate mind map.");
//       }

//       const data = await response.json();
//       if (data.nodes && data.edges) {
//         setNodes(data.nodes);
//         setEdges(data.edges);
//       } else {
//         throw new Error("Received invalid mind map data from server.");
//       }

//     } catch (error) {
//       console.error("Error generating mind map:", error);
//       alert(`An error occurred: ${error instanceof Error ? error.message : 'Unknown error'}`);
//     } finally {
//       setIsLoading(false);
//     }
//   };
//  const handleSave = () => {
//     const container = mindMapContainerRef.current;
//     if (!container || nodes.length === 0) {
//       alert("No mind map to save!");
//       return;
//     }

//     const controls = container.querySelector('.react-flow__controls') as HTMLElement;
//     if (controls) {
//       controls.style.display = 'none';
//     }

//     html2canvas(container, { 
//         useCORS: true,
//         backgroundColor: '#ffffff'
//     }).then((canvas) => {
//       if (controls) {
//         controls.style.display = 'block';
//       }

//       // Create a link element to download the image
//       const link = document.createElement('a');
//       link.download = 'mindmap.png';
//       link.href = canvas.toDataURL('image/png');
//       link.click();

//     }).catch(err => {
//         if (controls) {
//             controls.style.display = 'block';
//         }
//         console.error("Failed to generate PNG:", err);
//         alert("Sorry, something went wrong while saving the PNG.");
//     });
//   };
// //  const handleSave = () => {
// //     const container = mindMapContainerRef.current;
// //     if (!container || nodes.length === 0) {
// //       alert("No mind map to save!");
// //       return;
// //     }

// //     const controls = container.querySelector('.react-flow__controls') as HTMLElement;
// //     if (controls) {
// //       controls.style.display = 'none';
// //     }

// //     html2canvas(container, { 
// //         useCORS: true,
// //         backgroundColor: '#ffffff'
// //     }).then((canvas) => {
// //       if (controls) {
// //         controls.style.display = 'block';
// //       }

// //       // Create a link element to download the image
// //       const link = document.createElement('a');
// //       link.download = 'mindmap.png';
// //       link.href = canvas.toDataURL('image/png');
// //       link.click();

// //     }).catch(err => {
// //         if (controls) {
// //             controls.style.display = 'block';
// //         }
// //         console.error("Failed to generate PNG:", err);
// //         alert("Sorry, something went wrong while saving the PNG.");
// //     });
// //   };

//   return (
//     <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#90e0ef] via-[#0077b6] to-[#03045e] p-4 space-y-6">
//       <div className="absolute top-6 left-6 flex items-center gap-3 z-50">
//         <img src="/logo.png" alt="SparkSpace Logo" className="w-10 h-10" />
//         <h1 className="text-4xl font-bold text-white tracking-wide">SparkSpace</h1>
//       </div>

//       <div className="bg-white rounded-xl p-4 w-full max-w-xl shadow-md space-y-2 mt-12">
//         <input
//           type="text"
//           placeholder="Enter a link to generate a mind map"
//           value={link}
//           onChange={handleLinkChange}
//           className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none"
//           disabled={isLoading}
//         />
//         <div className="flex items-center justify-between">
//           <label className="flex items-center space-x-2 cursor-pointer text-gray-600 hover:text-indigo-600">
//             <Paperclip className="w-4 h-4" />
//             <input type="file" onChange={handleFileChange} className="hidden" disabled={isLoading} />
//             <span className="text-sm truncate max-w-[200px]">
//               {file ? file.name : 'or attach a file'}
//             </span>
//           </label>
//           <button
//             onClick={handleGenerate}
//             className="bg-indigo-600 text-white px-6 py-2 rounded-full text-sm font-semibold hover:bg-indigo-700 disabled:bg-gray-400"
//             disabled={isLoading}
//           >
//             {isLoading ? 'Generating...' : 'Generate'}
//           </button>
//         </div>
//       </div>

//       <div className="bg-white/90 w-full max-w-4xl h-[500px] rounded-xl shadow-lg" ref={mindMapContainerRef}>
//         {isLoading ? (
//           <div className="w-full h-full flex items-center justify-center">
//             <p className="text-gray-700">Generating your mind map, please wait...</p>
//           </div>
//         ) : (
//           <ReactFlow
//             nodes={nodes}
//             edges={edges}
//             onNodesChange={onNodesChange}
//             onEdgesChange={onEdgesChange}
//             fitView
//           >
//             <Controls />
//             <Background />
//           </ReactFlow>
//         )}
//       </div>

//       <button
//         onClick={handleSave}
//         className="bg-red-500 hover:bg-red-600 text-white px-6 py-2 rounded-full font-semibold disabled:bg-gray-400"
//         disabled={isLoading || nodes.length === 0}
//       >
//         Save as PNG
//       </button>
//     </div>
//   );
// };

// export default MindMapGenerator;
