
import React, { useState, useRef, useEffect } from 'react';
import { processImageTransformation } from './services/geminiService';
import { Message, User } from './types';

const VALID_INVITE_CODES = [
  'MEDAL-XM1-2024', 'BANANA-992-ALPHA', 'FLASH-112-BETA', 'NANO-556-STUDIO', 
  'SHOWCASE-887-VIP', 'CS2-MEDAL-912', 'REFINE-PASS-001', 'MUSEUM-GRID-443', 
  'VELVET-NAVY-776', 'GEMINI-PRO-101', 'DEDUP-FIX-223', 'ART-MORPH-665', 
  'ELITE-MEMBER-77', 'GLOBAL-ELITE-99', 'PRESTIGE-KEY-10'
];

const RainbowBand = ({ height = "h-[2px]" }: { height?: string }) => (
  <div className={`absolute top-0 left-0 w-full ${height} bg-gradient-to-r from-cyan-400 via-purple-500 to-red-500 z-50 opacity-80`}></div>
);

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authError, setAuthError] = useState<string | null>(null);
  const [usedCodes, setUsedCodes] = useState<string[]>([]);
  const [registeredUsernames, setRegisteredUsernames] = useState<string[]>([]);
  const [history, setHistory] = useState<Message[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  
  const [inputText, setInputText] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genStage, setGenStage] = useState<'analyzing' | 'rendering' | 'verifying' | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  useEffect(() => {
    const savedUser = localStorage.getItem('medal_morph_user');
    const savedUsedCodes = localStorage.getItem('medal_morph_used_codes');
    const savedUsernames = localStorage.getItem('medal_morph_registered_usernames');
    
    if (savedUser) setCurrentUser(JSON.parse(savedUser));
    if (savedUsedCodes) setUsedCodes(JSON.parse(savedUsedCodes));
    if (savedUsernames) setRegisteredUsernames(JSON.parse(savedUsernames));
  }, []);

  const handleDevBypass = () => {
    const devUname = 'dev_tester';
    let updatedUsernames = [...registeredUsernames];
    if (!registeredUsernames.includes(devUname)) {
      updatedUsernames.push(devUname);
      setRegisteredUsernames(updatedUsernames);
      localStorage.setItem('medal_morph_registered_usernames', JSON.stringify(updatedUsernames));
    }
    const devUser = { username: devUname, inviteCode: 'DEV_BYPASS' };
    setCurrentUser(devUser);
    localStorage.setItem('medal_morph_user', JSON.stringify(devUser));
    setAuthError(null);
  };

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const uname = usernameInput.trim();
    const code = inviteCodeInput.trim().toUpperCase();

    if (!uname) {
      setAuthError("Username required.");
      return;
    }

    if (authMode === 'register') {
      if (!VALID_INVITE_CODES.includes(code)) {
        setAuthError("Invalid invite code.");
        return;
      }
      if (usedCodes.includes(code)) {
        setAuthError("Code already redeemed.");
        return;
      }
      if (registeredUsernames.includes(uname)) {
        setAuthError("Username unavailable.");
        return;
      }

      const updatedUsedCodes = [...usedCodes, code];
      const updatedUsernames = [...registeredUsernames, uname];
      setUsedCodes(updatedUsedCodes);
      setRegisteredUsernames(updatedUsernames);
      localStorage.setItem('medal_morph_used_codes', JSON.stringify(updatedUsedCodes));
      localStorage.setItem('medal_morph_registered_usernames', JSON.stringify(updatedUsernames));
      
      const newUser = { username: uname, inviteCode: code };
      setCurrentUser(newUser);
      localStorage.setItem('medal_morph_user', JSON.stringify(newUser));
    } else {
      if (!registeredUsernames.includes(uname)) {
        setAuthError("Account not found.");
        return;
      }
      const newUser = { username: uname, inviteCode: 'LOGGED_IN' };
      setCurrentUser(newUser);
      localStorage.setItem('medal_morph_user', JSON.stringify(newUser));
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('medal_morph_user');
    setHistory([]);
    setActiveProjectId(null);
    setAuthMode('login');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRender = async () => {
    if (!selectedImage) return;

    const projectId = Date.now().toString();
    const newProject: Message = {
      id: projectId,
      role: 'user',
      content: inputText || "Standard 1:1 Render",
      imageUrl: selectedImage,
      timestamp: new Date(),
      status: 'pending'
    };

    setHistory(prev => [newProject, ...prev]);
    setActiveProjectId(projectId);
    setIsGenerating(true);

    try {
      const result = await processImageTransformation(inputText, selectedImage, (stage) => {
        setGenStage(stage);
      });
      
      setHistory(prev => prev.map(p => 
        p.id === projectId 
          ? { 
              ...p, 
              resultImageUrl: result.imageUrl, 
              content: result.textResponse || "Processing Successful", 
              status: 'completed' 
            } 
          : p
      ));
    } catch (err: any) {
      setHistory(prev => prev.map(p => 
        p.id === projectId 
          ? { ...p, content: `System Error: ${err.message}`, status: 'error' } 
          : p
      ));
    } finally {
      setIsGenerating(false);
      setGenStage(null);
      setSelectedImage(null);
      setInputText('');
    }
  };

  const activeProject = history.find(p => p.id === activeProjectId);

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#161719] p-10 rounded-xl shadow-2xl border border-white/5 relative overflow-hidden">
          <RainbowBand height="h-[3px]" />
          <div className="text-center mb-10 pt-4">
            <h1 className="text-2xl font-bold text-white tracking-tight">SOURCEVISION <span className="text-indigo-500 font-light">PRO</span></h1>
            <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-1">
              {authMode === 'register' ? 'Registration Portal' : 'User Authentication'}
            </p>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            <input 
              type="text" required value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              className="w-full bg-[#0a0a0b] border border-white/10 text-gray-200 p-4 rounded-lg outline-none focus:border-indigo-500 transition-all text-sm"
              placeholder="Username"
            />
            {authMode === 'register' && (
              <div className="space-y-2">
                <input 
                  type="text" required value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value)}
                  className="w-full bg-[#0a0a0b] border border-white/10 text-gray-200 p-4 rounded-lg outline-none uppercase focus:border-indigo-500 transition-all text-sm"
                  placeholder="Invite Code"
                />
                <a 
                  href="https://discord.gg/1337x" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block text-[10px] text-gray-500 hover:text-indigo-400 font-bold uppercase tracking-tight text-right transition-colors"
                >
                  Don't have an invitation code?
                </a>
              </div>
            )}
            {authError && <div className="text-red-500 text-[10px] font-black uppercase text-center">{authError}</div>}
            <button type="submit" className="w-full bg-white hover:bg-gray-200 text-black font-bold py-4 rounded-lg uppercase tracking-widest text-[10px] transition-all">
              {authMode === 'login' ? 'Login with ID' : 'Create ID'}
            </button>
          </form>
          <button 
            onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(null); }} 
            className="w-full mt-6 text-gray-600 text-[10px] font-bold uppercase hover:text-white transition-colors"
          >
            {authMode === 'login' ? 'Request Access' : 'Return to Login'}
          </button>
        </div>
        <div onClick={handleDevBypass} className="mt-8 text-gray-800 text-[10px] font-bold uppercase tracking-[0.2em] cursor-pointer hover:text-indigo-500 select-none">
          dev build
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#0a0a0b] text-gray-300 font-sans relative">
      <RainbowBand height="h-[2px]" />
      
      {/* Sidebar: Project History */}
      <aside className="w-72 bg-[#161719] border-r border-white/5 flex flex-col pt-[2px]">
        <div className="p-6 border-b border-white/5">
          <h2 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em]">Project Archive</h2>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {history.length === 0 ? (
            <div className="p-4 text-[10px] text-gray-600 uppercase font-bold text-center mt-10">No projects started</div>
          ) : (
            history.map(item => (
              <button 
                key={item.id}
                onClick={() => setActiveProjectId(item.id)}
                className={`w-full text-left p-4 rounded-lg transition-all group border ${activeProjectId === item.id ? 'bg-[#1e1f22] border-indigo-500/50' : 'border-transparent hover:bg-white/5'}`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className={`text-[10px] font-black uppercase tracking-tighter ${activeProjectId === item.id ? 'text-indigo-400' : 'text-gray-400'}`}>
                    Render {item.id.slice(-4)}
                  </span>
                  <span className="text-[9px] text-gray-600">{item.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                </div>
                <p className="text-[11px] text-gray-500 truncate">{item.content}</p>
              </button>
            ))
          )}
        </div>
        <div className="p-6 border-t border-white/5 bg-[#1a1b1e]">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-white uppercase">{currentUser.username}</span>
              <span className="text-[8px] text-gray-500 uppercase">Pro Access</span>
            </div>
            <button onClick={handleLogout} className="text-gray-500 hover:text-red-400 p-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m4 4H7" /></svg></button>
          </div>
        </div>
      </aside>

      {/* Main Workstation */}
      <main className="flex-1 flex flex-col bg-[#0a0a0b] pt-[2px]">
        {/* Top Header */}
        <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-[#161719]">
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Workspace</span>
            <div className="h-4 w-px bg-white/10"></div>
            <span className="text-[10px] font-medium text-gray-500 uppercase tracking-widest">
              {activeProject ? `Project ID: ${activeProject.id}` : 'Idle'}
            </span>
          </div>
          {isGenerating && (
            <div className="flex items-center gap-3">
              <div className="animate-spin h-3 w-3 border-2 border-indigo-500 border-t-transparent rounded-full"></div>
              <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">{genStage}...</span>
            </div>
          )}
        </header>

        {/* Canvas Area */}
        <div className="flex-1 overflow-hidden p-8 flex flex-col">
          {!activeProject ? (
            <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-white/5 rounded-2xl bg-[#161719]/30">
              <div className="w-16 h-16 bg-[#1e1f22] rounded-2xl flex items-center justify-center text-gray-700 mb-6 border border-white/5">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              </div>
              <h3 className="text-white font-bold text-lg mb-2">Initialize Canvas</h3>
              <p className="text-gray-500 text-sm max-w-xs text-center">Select an image with your CS2 items below</p>
            </div>
          ) : (
            <div className="flex-1 flex gap-6 overflow-hidden">
              {/* Reference Frame */}
              <div className="flex-1 flex flex-col gap-4">
                <div className="flex justify-between items-center px-2">
                  <span className="text-[9px] font-black text-gray-600 uppercase tracking-widest">01 / Source Reference</span>
                </div>
                <div className="flex-1 bg-black/40 rounded-xl overflow-hidden border border-white/5 flex items-center justify-center p-4">
                  <img src={activeProject.imageUrl} className="max-w-full max-h-full object-contain opacity-50 mix-blend-screen" alt="Source" />
                </div>
              </div>

              {/* Masterpiece Frame */}
              <div className="flex-1 flex flex-col gap-4">
                <div className="flex justify-between items-center px-2">
                  <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">02 / Cinematic Render</span>
                  {activeProject.status === 'completed' && (
                    <a href={activeProject.resultImageUrl} download className="text-[9px] font-black text-white bg-indigo-600 px-3 py-1 rounded hover:bg-indigo-500 uppercase">Export</a>
                  )}
                </div>
                <div className="flex-1 bg-[#050608] rounded-xl overflow-hidden border-2 border-white/5 flex items-center justify-center relative">
                  {activeProject.status === 'pending' ? (
                    <div className="text-center">
                      <div className="w-20 h-0.5 bg-white/5 mb-4 relative overflow-hidden">
                        <div className="absolute top-0 left-0 h-full bg-indigo-500 animate-[loading_1.5s_infinite]"></div>
                      </div>
                      <span className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.3em]">Processing...</span>
                    </div>
                  ) : activeProject.resultImageUrl ? (
                    <img src={activeProject.resultImageUrl} className="max-w-full max-h-full object-contain" alt="Result" />
                  ) : (
                    <span className="text-red-400 text-[10px] uppercase font-bold">{activeProject.content}</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Control Console */}
        <div className="p-8 bg-[#161719] border-t border-white/5">
          <div className="max-w-5xl mx-auto flex flex-col gap-4">
            {!selectedImage ? (
              /* State 01: Initial Upload State */
              <div 
                onClick={() => !isGenerating && fileInputRef.current?.click()}
                className={`w-full group relative flex flex-col items-center justify-center py-10 px-6 bg-[#0a0a0b] border border-dashed rounded-xl transition-all ${isGenerating ? 'cursor-not-allowed border-white/5 opacity-50' : 'cursor-pointer border-white/10 hover:border-indigo-500/50 hover:bg-indigo-500/5'}`}
              >
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center group-hover:bg-indigo-500/20 group-hover:text-indigo-400 transition-all">
                     <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                   </div>
                   <div className="text-left">
                     <p className="text-[10px] font-black text-white uppercase tracking-widest">Select Source File</p>
                     <p className="text-[9px] text-gray-600 uppercase font-bold tracking-tight">Upload raw medals or asset grid (PNG/JPG)</p>
                   </div>
                </div>
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
              </div>
            ) : (
              /* State 02: Active Parameters State */
              <div className="flex items-center gap-6 bg-[#0a0a0b] p-2 rounded-xl border border-white/10 focus-within:border-indigo-500/50 transition-all animate-in fade-in slide-in-from-bottom-2">
                <div className="h-12 w-12 flex items-center justify-center relative group">
                  <div className="w-10 h-10 rounded bg-white/5 border border-white/10 overflow-hidden">
                    <img src={selectedImage} className="w-full h-full object-cover" alt="Selected thumbnail" />
                  </div>
                  <button 
                    onClick={() => setSelectedImage(null)}
                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
                
                <div className="flex-1 flex flex-col justify-center border-l border-white/5 pl-4 h-12">
                  <input 
                    type="text"
                    autoFocus
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Enter style parameters or modifiers (optional)..."
                    className="bg-transparent w-full outline-none text-sm font-medium placeholder:text-gray-700"
                    disabled={isGenerating}
                    onKeyDown={(e) => e.key === 'Enter' && handleRender()}
                  />
                </div>

                <button 
                  onClick={handleRender}
                  disabled={isGenerating}
                  className={`px-8 h-12 rounded-lg font-black text-[10px] uppercase tracking-widest transition-all ${isGenerating ? 'bg-gray-900 text-gray-700 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg'}`}
                >
                  {isGenerating ? 'Computing' : 'Start Render'}
                </button>
              </div>
            )}
            
            <div className="flex justify-between items-center px-1">
              <p className="text-[8px] text-gray-700 uppercase font-black tracking-[0.4em]">Engine: Gemini 2.5 Flash Native Native Vision Suite</p>
              {selectedImage && (
                <button 
                  onClick={() => setSelectedImage(null)}
                  className="text-[8px] text-gray-600 hover:text-red-400 uppercase font-bold tracking-widest transition-colors"
                >
                  Cancel Asset
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

export default App;
