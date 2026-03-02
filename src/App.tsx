import React, { useState, useEffect, useCallback } from 'react';
import { 
  Trophy, 
  Zap, 
  Shield, 
  Coins, 
  Gem, 
  Settings, 
  User as UserIcon, 
  Play, 
  Flame, 
  Award, 
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  SkipForward,
  Divide,
  TrendingUp,
  History,
  Beaker,
  Film,
  Globe,
  Home,
  Users,
  Volume2,
  VolumeX,
  Target,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Confetti from 'react-confetti';
import { Howl } from 'howler';

// --- TYPES ---
type Difficulty = 'Easy' | 'Medium' | 'Hard';

interface Question {
  id: string;
  category: string;
  difficulty: Difficulty;
  question: string;
  correctAnswer: string;
  options: string[];
}

interface UserState {
  level: number;
  xp: number;
  coins: number;
  gems: number;
  streak: number;
  bestStreak: number;
  totalCorrect: number;
  totalPlayed: number;
  inventory: Record<string, number>;
  mastery: Record<string, number>;
  username: string;
  avatar: string;
}

// --- MOCK DATA ---
const QUESTIONS: Question[] = [
  { id: '1', category: 'Science', difficulty: 'Easy', question: "What is the chemical symbol for Gold?", correctAnswer: "Au", options: ["Ag", "Au", "Pb", "Fe"] },
  { id: '2', category: 'Science', difficulty: 'Medium', question: "What is the hardest natural substance on Earth?", correctAnswer: "Diamond", options: ["Gold", "Iron", "Diamond", "Quartz"] },
  { id: '3', category: 'History', difficulty: 'Hard', question: "In what year did the French Revolution begin?", correctAnswer: "1789", options: ["1776", "1789", "1804", "1815"] },
  { id: '4', category: 'Pop Culture', difficulty: 'Easy', question: "Who played Jack Sparrow in Pirates of the Caribbean?", correctAnswer: "Johnny Depp", options: ["Brad Pitt", "Johnny Depp", "Tom Cruise", "Will Smith"] },
  { id: '5', category: 'Geography', difficulty: 'Medium', question: "Which is the smallest country in the world?", correctAnswer: "Vatican City", options: ["Monaco", "Malta", "Vatican City", "San Marino"] },
  { id: '6', category: 'Science', difficulty: 'Hard', question: "Which element has the atomic number 1?", correctAnswer: "Hydrogen", options: ["Oxygen", "Carbon", "Hydrogen", "Helium"] },
  { id: '7', category: 'History', difficulty: 'Medium', question: "Who was the first President of the United States?", correctAnswer: "George Washington", options: ["Thomas Jefferson", "John Adams", "George Washington", "Abraham Lincoln"] },
  { id: '8', category: 'Pop Culture', difficulty: 'Medium', question: "What is the highest-grossing film of all time (unadjusted)?", correctAnswer: "Avatar", options: ["Avengers: Endgame", "Titanic", "Avatar", "Star Wars: Ep VII"] },
];

const POWER_UPS = [
  { id: '5050', name: '50:50', icon: <Divide />, description: 'Removes 2 wrong answers', cost: 100 },
  { id: 'skip', name: 'Skip', icon: <SkipForward />, description: 'Skip current question', cost: 150 },
  { id: 'double', name: 'Double', icon: <TrendingUp />, description: 'Double points earned', cost: 200 },
];

const CATEGORIES = [
  { id: 'Science', icon: <Beaker />, color: 'emerald' },
  { id: 'History', icon: <History />, color: 'amber' },
  { id: 'Geography', icon: <Globe />, color: 'blue' },
  { id: 'Pop Culture', icon: <Film />, color: 'purple' },
];

// --- SOUNDS ---
const sounds = {
  click: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3'], volume: 0.5 }),
  correct: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3'], volume: 0.5 }),
  wrong: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3'], volume: 0.5 }),
  levelUp: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3'], volume: 0.5 }),
  powerUp: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2005/2005-preview.mp3'], volume: 0.5 }),
};

// --- UTILS ---
const getXPForLevel = (level: number) => level * 500;
const calculatePoints = (difficulty: Difficulty, timeRemaining: number, streak: number, double: boolean) => {
  const base = difficulty === 'Easy' ? 100 : difficulty === 'Medium' ? 200 : 300;
  const timeBonus = Math.floor(timeRemaining * 10);
  const streakBonus = streak * 15;
  const total = base + timeBonus + streakBonus;
  return double ? total * 2 : total;
};

// --- COMPONENTS ---

const ProgressBar = ({ value, max, color = "bg-indigo-600", height = "h-2" }: { value: number, max: number, color?: string, height?: string }) => (
  <div className={`w-full bg-gray-200 rounded-full ${height} overflow-hidden shadow-inner`}>
    <motion.div 
      initial={{ width: 0 }}
      animate={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      className={`${height} ${color} shadow-[0_0_10px_rgba(0,0,0,0.1)]`}
    />
  </div>
);

// --- MAIN APP COMPONENT ---

export default function QuizBattleApp() {
  const [view, setView] = useState<'home' | 'battle' | 'results' | 'shop' | 'profile' | 'leaderboard'>('home');
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('sound') !== 'false');
  const [user, setUser] = useState<UserState>(() => {
    const saved = localStorage.getItem('quiz_user');
    return saved ? JSON.parse(saved) : {
      level: 1,
      xp: 0,
      coins: 500,
      gems: 10,
      streak: 0,
      bestStreak: 0,
      totalCorrect: 0,
      totalPlayed: 0,
      inventory: { '5050': 2, 'skip': 1, 'double': 1 },
      mastery: { 'Science': 0, 'History': 0, 'Geography': 0, 'Pop Culture': 0 },
      username: "Player_" + Math.floor(Math.random() * 9000 + 1000),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${Math.random()}`
    };
  });

  const [gameState, setGameState] = useState<{
    questions: Question[];
    currentIndex: number;
    score: number;
    points: number;
    timeLeft: number;
    streak: number;
    maxStreak: number;
    isCorrect: boolean | null;
    showFeedback: boolean;
    mode: 'QuickFire' | 'Practice';
    excludedOptions: Set<string>;
    isDouble: boolean;
    battleOpponent: { name: string; avatar: string; score: number };
  } | null>(null);

  // --- PERSISTENCE ---
  useEffect(() => {
    localStorage.setItem('quiz_user', JSON.stringify(user));
    localStorage.setItem('sound', soundEnabled.toString());
  }, [user, soundEnabled]);

  // --- GAMEPLAY HANDLERS ---
  const startBattle = (mode: 'QuickFire' | 'Practice' = 'QuickFire') => {
    if (soundEnabled) sounds.click.play();
    const gameQuestions = [...QUESTIONS].sort(() => Math.random() - 0.5).slice(0, 5);
    setGameState({
      questions: gameQuestions,
      currentIndex: 0,
      score: 0,
      points: 0,
      timeLeft: 15,
      streak: 0,
      maxStreak: 0,
      isCorrect: null,
      showFeedback: false,
      mode,
      excludedOptions: new Set(),
      isDouble: false,
      battleOpponent: {
        name: "Rival_" + Math.floor(Math.random() * 100),
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=rival${Math.random()}`,
        score: 0
      }
    });
    setView('battle');
  };

  // Timer Effect
  useEffect(() => {
    if (!gameState || gameState.showFeedback || gameState.mode === 'Practice') return;

    const timer = setInterval(() => {
      setGameState(prev => {
        if (!prev) return null;
        if (prev.timeLeft <= 0) {
          handleAnswer(""); // Timeout
          return prev;
        }
        // Randomly update opponent score to simulate "Battle"
        const oppScore = Math.random() > 0.9 ? prev.battleOpponent.score + 100 : prev.battleOpponent.score;
        return { 
          ...prev, 
          timeLeft: prev.timeLeft - 0.1,
          battleOpponent: { ...prev.battleOpponent, score: oppScore }
        };
      });
    }, 100);

    return () => clearInterval(timer);
  }, [gameState?.currentIndex, gameState?.showFeedback, gameState?.mode]);

  const handleAnswer = (answer: string) => {
    if (!gameState || gameState.showFeedback) return;

    const currentQ = gameState.questions[gameState.currentIndex];
    const isCorrect = answer === currentQ.correctAnswer;
    
    if (isCorrect) {
      if (soundEnabled) sounds.correct.play();
      const earned = calculatePoints(currentQ.difficulty, gameState.timeLeft, gameState.streak, gameState.isDouble);
      
      setGameState(prev => {
        if (!prev) return null;
        const newStreak = prev.streak + 1;
        return {
          ...prev,
          isCorrect: true,
          showFeedback: true,
          score: prev.score + 1,
          points: prev.points + earned,
          streak: newStreak,
          maxStreak: Math.max(prev.maxStreak, newStreak),
          isDouble: false
        };
      });
    } else {
      if (soundEnabled) sounds.wrong.play();
      setGameState(prev => {
        if (!prev) return null;
        return {
          ...prev,
          isCorrect: false,
          showFeedback: true,
          streak: 0,
          isDouble: false
        };
      });
    }

    setTimeout(() => {
      setGameState(prev => {
        if (!prev) return null;
        if (prev.currentIndex >= prev.questions.length - 1) {
          finishGame(prev);
          return prev;
        }
        return {
          ...prev,
          currentIndex: prev.currentIndex + 1,
          timeLeft: 15,
          isCorrect: null,
          showFeedback: false,
          excludedOptions: new Set()
        };
      });
    }, 1500);
  };

  const finishGame = (finalState: NonNullable<typeof gameState>) => {
    const xpGained = Math.floor(finalState.points / 10);
    const coinsGained = Math.floor(finalState.score * 25);
    
    setUser(prev => {
      let newXP = prev.xp + xpGained;
      let newLevel = prev.level;
      while (newXP >= getXPForLevel(newLevel)) {
        newXP -= getXPForLevel(newLevel);
        newLevel++;
        if (soundEnabled) sounds.levelUp.play();
      }

      const lastCat = finalState.questions[0].category;
      const newMastery = { ...prev.mastery, [lastCat]: (prev.mastery[lastCat] || 0) + finalState.score };

      return {
        ...prev,
        level: newLevel,
        xp: newXP,
        coins: prev.coins + coinsGained,
        totalCorrect: prev.totalCorrect + finalState.score,
        totalPlayed: prev.totalPlayed + 1,
        bestStreak: Math.max(prev.bestStreak, finalState.maxStreak),
        mastery: newMastery
      };
    });

    setView('results');
  };

  const usePowerUp = (id: string) => {
    if (!gameState || user.inventory[id] <= 0 || gameState.showFeedback) return;
    if (soundEnabled) sounds.powerUp.play();

    setUser(prev => ({
      ...prev,
      inventory: { ...prev.inventory, [id]: prev.inventory[id] - 1 }
    }));

    if (id === '5050') {
      const currentQ = gameState.questions[gameState.currentIndex];
      const wrong = currentQ.options.filter(o => o !== currentQ.correctAnswer);
      const toRemove = wrong.sort(() => Math.random() - 0.5).slice(0, 2);
      setGameState(prev => prev ? { ...prev, excludedOptions: new Set(toRemove) } : null);
    } else if (id === 'skip') {
      handleAnswer(gameState.questions[gameState.currentIndex].correctAnswer); // Auto correct for skip as reward
    } else if (id === 'double') {
      setGameState(prev => prev ? { ...prev, isDouble: true } : null);
    }
  };

  // --- RENDERERS ---

  const HomeView = () => (
    <div className="p-6 pb-32 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="relative group">
            <div className="absolute inset-0 bg-indigo-400 blur-md opacity-20 group-hover:opacity-40 transition-opacity rounded-full" />
            <img src={user.avatar} className="w-14 h-14 rounded-full bg-white border-2 border-white shadow-md relative z-10" alt="Avatar" />
            <div className="absolute -bottom-1 -right-1 bg-gradient-to-tr from-yellow-400 to-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-white z-20">
              L{user.level}
            </div>
          </div>
          <div>
            <h2 className="font-black text-slate-800 text-lg leading-tight">{user.username}</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="bg-orange-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-500 fill-orange-500" />
                <span className="text-[10px] font-bold text-orange-700">3 DAY STREAK</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-2xl shadow-sm border border-slate-50">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-black text-slate-700 text-sm tracking-tight">{user.coins}</span>
          </div>
        </div>
      </div>

      {/* Main Experience Bar */}
      <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100 mb-8 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
          <Sparkles className="w-20 h-20 text-indigo-600" />
        </div>
        <div className="flex justify-between items-end mb-3">
          <div>
            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest block mb-1">Current Level</span>
            <div className="flex items-baseline gap-1">
               <span className="text-3xl font-black text-indigo-900 leading-none">{user.level}</span>
               <span className="text-xs font-bold text-indigo-300">of 100</span>
            </div>
          </div>
          <div className="text-right">
             <span className="text-xs font-bold text-slate-400">{Math.floor(user.xp)} / {getXPForLevel(user.level)} XP</span>
          </div>
        </div>
        <ProgressBar value={user.xp} max={getXPForLevel(user.level)} height="h-3" color="bg-indigo-600" />
      </div>

      {/* Battle Cards */}
      <div className="grid grid-cols-1 gap-4 mb-8">
        <button 
          onClick={() => startBattle('QuickFire')}
          className="relative overflow-hidden group active:scale-[0.98] transition-all"
        >
          <div className="bg-indigo-600 p-6 rounded-[32px] text-white flex items-center justify-between shadow-xl shadow-indigo-100">
            <div className="relative z-10">
              <div className="bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest inline-block mb-2">Multiplayer</div>
              <h3 className="text-2xl font-black mb-1">Ranked Battle</h3>
              <p className="text-indigo-100 text-sm font-medium">Win to earn XP & Coins</p>
            </div>
            <div className="bg-white/10 p-4 rounded-3xl backdrop-blur-sm relative z-10 group-hover:rotate-12 transition-transform">
              <Zap className="w-10 h-10 fill-white" />
            </div>
            {/* Decoration */}
            <div className="absolute -right-4 -bottom-4 w-32 h-32 bg-white/5 rounded-full blur-2xl" />
          </div>
        </button>

        <div className="grid grid-cols-2 gap-4">
          <button onClick={() => startBattle('Practice')} className="bg-white border border-slate-100 p-6 rounded-[32px] text-left hover:bg-slate-50 active:scale-95 transition-all">
            <div className="bg-emerald-50 w-12 h-12 rounded-2xl flex items-center justify-center text-emerald-600 mb-4">
              <Target className="w-6 h-6" />
            </div>
            <h4 className="font-black text-slate-800">Practice</h4>
            <p className="text-xs text-slate-400 font-medium mt-1">Chill, no timers</p>
          </button>
          <button onClick={() => setView('leaderboard')} className="bg-white border border-slate-100 p-6 rounded-[32px] text-left hover:bg-slate-50 active:scale-95 transition-all">
            <div className="bg-amber-50 w-12 h-12 rounded-2xl flex items-center justify-center text-amber-600 mb-4">
              <Trophy className="w-6 h-6" />
            </div>
            <h4 className="font-black text-slate-800">Ranking</h4>
            <p className="text-xs text-slate-400 font-medium mt-1">Global Standings</p>
          </button>
        </div>
      </div>

      {/* Categories Grid */}
      <div className="flex items-center justify-between mb-4 px-1">
        <h3 className="font-black text-slate-800 uppercase tracking-widest text-xs">Categories</h3>
        <button className="text-[10px] font-black text-indigo-600">VIEW ALL</button>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {CATEGORIES.map(cat => (
          <div key={cat.id} className="group cursor-pointer">
            <div className={`aspect-square rounded-2xl flex items-center justify-center bg-${cat.color}-50 text-${cat.color}-600 mb-2 transition-transform group-active:scale-90 border border-${cat.color}-100/50`}>
              {React.cloneElement(cat.icon as React.ReactElement, { className: "w-6 h-6" })}
            </div>
            <div className="text-[9px] font-black text-slate-400 uppercase text-center tracking-tighter truncate">{cat.id}</div>
          </div>
        ))}
      </div>
    </div>
  );

  const BattleView = () => {
    if (!gameState) return null;
    const currentQ = gameState.questions[gameState.currentIndex];
    
    return (
      <div className="min-h-screen bg-white flex flex-col">
        {/* Battle Header - Versus UI */}
        <div className="bg-slate-900 p-6 text-white pt-12 rounded-b-[40px] shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-slate-800">
             <motion.div 
               initial={{ width: "100%" }}
               animate={{ width: `${(gameState.timeLeft / 15) * 100}%` }}
               className="h-full bg-indigo-500"
             />
          </div>
          
          <div className="flex items-center justify-between relative z-10">
            {/* Player Side */}
            <div className="flex flex-col items-center gap-2">
               <img src={user.avatar} className="w-12 h-12 rounded-full border-2 border-indigo-500" alt="Me" />
               <div className="text-[10px] font-black uppercase text-indigo-300">You</div>
               <div className="text-xl font-black">{gameState.points}</div>
            </div>

            {/* VS Badge */}
            <div className="flex flex-col items-center">
               <div className="bg-white/10 px-4 py-1 rounded-full text-[10px] font-black mb-2">Q {gameState.currentIndex + 1}/5</div>
               <div className="w-12 h-12 bg-indigo-600 rounded-full flex items-center justify-center font-black italic text-lg shadow-[0_0_20px_rgba(79,70,229,0.5)]">VS</div>
            </div>

            {/* Opponent Side */}
            <div className="flex flex-col items-center gap-2">
               <img src={gameState.battleOpponent.avatar} className="w-12 h-12 rounded-full border-2 border-pink-500" alt="Opponent" />
               <div className="text-[10px] font-black uppercase text-pink-300">{gameState.battleOpponent.name}</div>
               <div className="text-xl font-black">{gameState.battleOpponent.score}</div>
            </div>
          </div>
        </div>

        {/* Question Area */}
        <div className="flex-1 px-8 flex flex-col justify-center gap-8 bg-slate-50">
          <AnimatePresence mode="wait">
            <motion.div 
              key={gameState.currentIndex}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-center"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white border border-slate-200 rounded-full mb-6 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  {currentQ.category} • {currentQ.difficulty}
                </span>
              </div>
              <h2 className="text-2xl font-black text-slate-800 leading-tight min-h-[5rem]">
                {currentQ.question}
              </h2>
            </motion.div>
          </AnimatePresence>

          <div className="grid grid-cols-1 gap-4">
            {currentQ.options.map((option, idx) => {
              const isExcluded = gameState.excludedOptions.has(option);
              const isCorrect = option === currentQ.correctAnswer;
              const isSelected = gameState.showFeedback && isCorrect;
              const isWrong = gameState.showFeedback && !gameState.isCorrect && option !== currentQ.correctAnswer;

              return (
                <motion.button
                  key={idx}
                  disabled={gameState.showFeedback || isExcluded}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleAnswer(option)}
                  className={`
                    p-5 rounded-[24px] text-left font-black transition-all border-2 flex items-center justify-between group
                    ${isExcluded ? 'opacity-20 pointer-events-none' : ''}
                    ${!gameState.showFeedback ? 'bg-white border-white shadow-sm hover:border-indigo-100 hover:shadow-md' : 
                      isCorrect ? 'bg-emerald-500 border-emerald-500 text-white shadow-[0_10px_20px_rgba(16,185,129,0.3)]' : 
                      'bg-white border-slate-100 opacity-50'}
                  `}
                >
                  <span className="text-lg">{option}</span>
                  {gameState.showFeedback && isCorrect && <CheckCircle2 className="w-6 h-6" />}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Action Footer */}
        <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center gap-4">
           {POWER_UPS.map(pu => (
             <button
                key={pu.id}
                onClick={() => usePowerUp(pu.id)}
                disabled={user.inventory[pu.id] <= 0 || gameState.showFeedback}
                className={`
                  flex-1 p-3 rounded-2xl flex flex-col items-center gap-1 transition-all border
                  ${user.inventory[pu.id] > 0 ? 
                    'bg-white border-slate-200 shadow-sm active:bg-slate-50' : 
                    'bg-slate-100 border-transparent opacity-40 grayscale'}
                `}
             >
                <div className="text-indigo-600">{React.cloneElement(pu.icon as React.ReactElement, { className: "w-5 h-5" })}</div>
                <div className="text-[10px] font-black text-slate-800">{user.inventory[pu.id]}</div>
             </button>
           ))}
           
           <div className="h-10 w-[1px] bg-slate-200 mx-1" />

           <div className="flex-none bg-orange-100 text-orange-600 px-4 py-3 rounded-2xl flex items-center gap-2">
              <Flame className="w-5 h-5 fill-orange-600" />
              <span className="font-black text-lg leading-none">{gameState.streak}</span>
           </div>
        </div>
      </div>
    );
  };

  const ResultsView = () => {
    if (!gameState) return null;
    const isPerfect = gameState.score === gameState.questions.length;
    const won = gameState.points > gameState.battleOpponent.score;

    return (
      <div className="min-h-screen bg-indigo-900 flex flex-col items-center p-8 overflow-y-auto">
        {won && <Confetti recycle={false} numberOfPieces={300} gravity={0.1} />}
        
        <div className="bg-white w-full max-w-sm rounded-[48px] p-8 mt-16 shadow-2xl relative">
          <div className="absolute -top-16 left-1/2 -translate-x-1/2">
             <div className={`w-32 h-32 rounded-full flex items-center justify-center border-8 border-indigo-900 shadow-xl ${won ? 'bg-gradient-to-tr from-yellow-400 to-amber-500' : 'bg-slate-300'}`}>
                {won ? <Trophy className="w-16 h-16 text-white fill-white" /> : <XCircle className="w-16 h-16 text-slate-500" />}
             </div>
          </div>

          <div className="text-center mt-16 mb-8">
            <h2 className="text-4xl font-black text-slate-900 mb-2 leading-none">
              {won ? 'VICTORY!' : 'DEFEAT'}
            </h2>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">
              {isPerfect ? 'FLAWLESS PERFORMANCE' : 'GOOD EFFORT'}
            </p>
          </div>

          <div className="flex gap-4 mb-8">
            <div className="flex-1 bg-slate-50 p-4 rounded-3xl text-center border border-slate-100">
               <div className="text-[10px] font-black text-slate-400 uppercase mb-1">XP Gained</div>
               <div className="text-2xl font-black text-indigo-600">+{Math.floor(gameState.points / 10)}</div>
            </div>
            <div className="flex-1 bg-amber-50 p-4 rounded-3xl text-center border border-amber-100">
               <div className="text-[10px] font-black text-amber-500 uppercase mb-1">Coins</div>
               <div className="text-2xl font-black text-amber-600">+{gameState.score * 25}</div>
            </div>
          </div>

          <div className="space-y-4 mb-8">
            <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl">
               <span className="text-sm font-black text-slate-500 uppercase">Accuracy</span>
               <span className="text-sm font-black text-slate-900">{Math.round((gameState.score/5)*100)}%</span>
            </div>
            <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl">
               <span className="text-sm font-black text-slate-500 uppercase">Max Streak</span>
               <span className="text-sm font-black text-slate-900">{gameState.maxStreak}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
             <button 
               onClick={() => startBattle()}
               className="w-full bg-indigo-600 py-5 rounded-[24px] text-white font-black text-lg shadow-lg shadow-indigo-200 active:scale-95 transition-all"
             >
               Rematch
             </button>
             <button 
               onClick={() => setView('home')}
               className="w-full bg-slate-100 py-4 rounded-[24px] text-slate-800 font-black active:scale-95 transition-all"
             >
               Back to Home
             </button>
          </div>
        </div>
      </div>
    );
  };

  const ShopView = () => (
    <div className="p-6 pb-32 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-3xl font-black text-slate-900">Battle Shop</h2>
        <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-2xl border border-amber-100">
          <Coins className="w-4 h-4 text-amber-500" />
          <span className="font-black text-amber-700 text-sm">{user.coins}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {POWER_UPS.map(pu => (
          <div key={pu.id} className="bg-white p-5 rounded-[32px] border border-slate-100 flex items-center justify-between shadow-sm group">
            <div className="flex items-center gap-4">
              <div className="bg-indigo-50 p-4 rounded-2xl text-indigo-600 transition-transform group-active:scale-90">
                {pu.icon}
              </div>
              <div>
                <h4 className="font-black text-slate-800 leading-none mb-1">{pu.name}</h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{pu.description}</p>
              </div>
            </div>
            <button 
              onClick={() => {
                if (user.coins >= pu.cost) {
                  setUser(prev => ({
                    ...prev,
                    coins: prev.coins - pu.cost,
                    inventory: { ...prev.inventory, [pu.id]: (prev.inventory[pu.id] || 0) + 1 }
                  }));
                  if (soundEnabled) sounds.powerUp.play();
                }
              }}
              disabled={user.coins < pu.cost}
              className="bg-slate-900 disabled:bg-slate-200 text-white px-5 py-3 rounded-2xl font-black text-xs shadow-md active:scale-95 transition-all"
            >
              {pu.cost} <Coins className="inline w-3 h-3 mb-0.5 ml-1" />
            </button>
          </div>
        ))}
      </div>
      
      <div className="mt-12">
         <h3 className="font-black text-slate-800 mb-4 px-2">Premium Gems</h3>
         <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 p-6 rounded-[32px] text-white flex flex-col items-center gap-3">
               <Gem className="w-10 h-10 text-pink-300" />
               <div className="font-black text-xl">50 GEMS</div>
               <div className="bg-white/20 px-4 py-1.5 rounded-full font-bold text-xs">$0.99</div>
            </div>
            <div className="bg-gradient-to-br from-slate-800 to-slate-950 p-6 rounded-[32px] text-white flex flex-col items-center gap-3">
               <Gem className="w-10 h-10 text-pink-400" />
               <div className="font-black text-xl">250 GEMS</div>
               <div className="bg-white/20 px-4 py-1.5 rounded-full font-bold text-xs">$3.99</div>
            </div>
         </div>
      </div>
    </div>
  );

  const ProfileView = () => (
    <div className="p-6 pb-32 animate-in fade-in duration-500">
      <div className="flex flex-col items-center mb-10">
        <div className="relative mb-6">
          <div className="absolute inset-0 bg-indigo-500 blur-2xl opacity-20" />
          <img src={user.avatar} className="w-32 h-32 rounded-full border-8 border-white shadow-2xl relative z-10" alt="Avatar" />
          <button className="absolute bottom-1 right-1 bg-slate-900 p-3 rounded-full text-white shadow-xl z-20">
            <Settings className="w-5 h-5" />
          </button>
        </div>
        <h2 className="text-3xl font-black text-slate-900 leading-none mb-2">{user.username}</h2>
        <div className="bg-indigo-50 px-4 py-1.5 rounded-full">
           <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Master Quizzler</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-white p-6 rounded-[32px] border border-slate-100 text-center">
           <div className="text-3xl font-black text-slate-800 mb-1">{user.totalCorrect}</div>
           <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Correct Answers</div>
        </div>
        <div className="bg-white p-6 rounded-[32px] border border-slate-100 text-center">
           <div className="text-3xl font-black text-slate-800 mb-1">{user.bestStreak}</div>
           <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Max Streak</div>
        </div>
      </div>

      <h3 className="font-black text-slate-800 mb-6 px-2">Category Mastery</h3>
      <div className="space-y-4">
         {CATEGORIES.map(cat => {
           const score = user.mastery[cat.id] || 0;
           return (
             <div key={cat.id} className="bg-white p-5 rounded-[28px] border border-slate-50 shadow-sm flex items-center gap-4">
                <div className={`p-3 rounded-2xl bg-${cat.color}-50 text-${cat.color}-600`}>
                   {React.cloneElement(cat.icon as React.ReactElement, { className: "w-6 h-6" })}
                </div>
                <div className="flex-1">
                   <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-black text-slate-800">{cat.id}</span>
                      <span className="text-xs font-bold text-slate-400">{score}%</span>
                   </div>
                   <ProgressBar value={score} max={100} height="h-2" color={`bg-${cat.color}-500`} />
                </div>
             </div>
           );
         })}
      </div>
    </div>
  );

  // --- FINAL LAYOUT ---

  return (
    <div className="max-w-md mx-auto min-h-screen bg-slate-50 font-sans selection:bg-indigo-100 flex flex-col relative overflow-hidden">
      {/* Viewport */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          {view === 'home' && <HomeView key="home" />}
          {view === 'battle' && <BattleView key="battle" />}
          {view === 'results' && <ResultsView key="results" />}
          {view === 'shop' && <ShopView key="shop" />}
          {view === 'profile' && <ProfileView key="profile" />}
          {view === 'leaderboard' && (
            <div className="p-6 pb-32">
              <h2 className="text-3xl font-black text-slate-900 mb-8">Global Hall of Fame</h2>
              <div className="space-y-3">
                {[
                  { name: 'QuantumQuiz', score: 24500, rank: 1 },
                  { name: 'KnowledgeKing', score: 21200, rank: 2 },
                  { name: 'TriviaTitan', score: 18900, rank: 3 },
                  { name: user.username, score: user.totalCorrect * 125, rank: 142, me: true },
                ].map((player, i) => (
                  <div key={i} className={`flex items-center gap-4 p-5 rounded-[32px] transition-all ${player.me ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-200' : 'bg-white border border-slate-100 text-slate-800 shadow-sm'}`}>
                    <div className={`w-8 text-center font-black ${player.me ? 'text-indigo-200' : 'text-slate-400'}`}>#{player.rank}</div>
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${player.name}`} className="w-10 h-10 rounded-full bg-slate-100" />
                    <div className="flex-1 font-black truncate">{player.name}</div>
                    <div className="font-black text-lg">{player.score.toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </AnimatePresence>
      </main>

      {/* Persistent Bottom Nav */}
      {view !== 'battle' && view !== 'results' && (
        <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto z-[100] px-6 pb-8">
           <div className="bg-white/80 backdrop-blur-xl border border-slate-200 rounded-[32px] px-6 py-4 flex justify-between items-center shadow-[0_20px_40px_rgba(0,0,0,0.1)]">
              <button onClick={() => { sounds.click.play(); setView('home'); }} className={`p-2 transition-all ${view === 'home' ? 'text-indigo-600' : 'text-slate-400 hover:text-indigo-400'}`}>
                <Home className={`w-6 h-6 ${view === 'home' ? 'fill-indigo-600/10' : ''}`} />
              </button>
              <button onClick={() => { sounds.click.play(); setView('leaderboard'); }} className={`p-2 transition-all ${view === 'leaderboard' ? 'text-indigo-600' : 'text-slate-400 hover:text-indigo-400'}`}>
                <Trophy className={`w-6 h-6 ${view === 'leaderboard' ? 'fill-indigo-600/10' : ''}`} />
              </button>
              <div className="relative -top-10">
                <div className="absolute inset-0 bg-indigo-600 blur-xl opacity-30 rounded-full animate-pulse" />
                <button 
                  onClick={() => startBattle()}
                  className="bg-indigo-600 text-white p-5 rounded-full shadow-2xl shadow-indigo-300 relative z-10 active:scale-90 transition-all border-4 border-white"
                >
                  <Zap className="w-8 h-8 fill-white" />
                </button>
              </div>
              <button onClick={() => { sounds.click.play(); setView('shop'); }} className={`p-2 transition-all ${view === 'shop' ? 'text-indigo-600' : 'text-slate-400 hover:text-indigo-400'}`}>
                <ShoppingBag className={`w-6 h-6 ${view === 'shop' ? 'fill-indigo-600/10' : ''}`} />
              </button>
              <button onClick={() => { sounds.click.play(); setView('profile'); }} className={`p-2 transition-all ${view === 'profile' ? 'text-indigo-600' : 'text-slate-400 hover:text-indigo-400'}`}>
                <UserIcon className={`w-6 h-6 ${view === 'profile' ? 'fill-indigo-600/10' : ''}`} />
              </button>
           </div>
        </nav>
      )}

      {/* Global Controls */}
      <div className="fixed top-8 right-8 z-[200] flex gap-2">
         <button 
           onClick={() => setSoundEnabled(!soundEnabled)}
           className="bg-white/80 backdrop-blur-md p-3 rounded-2xl shadow-sm border border-slate-100 text-slate-400 hover:text-indigo-600 transition-colors"
         >
           {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
         </button>
      </div>
    </div>
  );
}