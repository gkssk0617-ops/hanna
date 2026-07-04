"use client";

import { useState, useEffect, useRef } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

// GCD helper for fraction simplification
const gcd = (a: number, b: number): number => {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
};

// Fraction simplification helper
const simplifyFraction = (num: number, den: number): [number, number] => {
  if (den === 0) return [num, den];
  const divisor = gcd(num, den);
  let sNum = num / divisor;
  let sDen = den / divisor;
  if (sDen < 0) {
    sNum = -sNum;
    sDen = -sDen;
  }
  return [sNum, sDen];
};

interface Question {
  expression: string;
  answer: string;
  explanation: string;
}

interface Ranking {
  id?: string;
  name: string;
  score: number;
  max_stage: number;
  created_at?: string;
}

type GameState = "LOBBY" | "PLAYING" | "GAMEOVER" | "RANKING";

export default function Home() {
  // Game States
  const [gameState, setGameState] = useState<GameState>("LOBBY");
  const [stage, setStage] = useState(1);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lives, setLives] = useState(5);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [userInput, setUserInput] = useState("");
  
  // Feedback States
  const [feedback, setFeedback] = useState<{
    type: "CORRECT" | "INCORRECT" | "SIMPLIFY" | null;
    message: string;
  }>({ type: null, message: "" });
  const [history, setHistory] = useState<{ question: string; answer: string; userAns: string; isCorrect: boolean }[]>([]);
  
  // Ranking States
  const [nickname, setNickname] = useState("");
  const [leaderboard, setLeaderboard] = useState<Ranking[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingRank, setIsLoadingRank] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // Generate question helper
  const generateQuestion = (stageNum: number): Question => {
    const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
    const randSign = () => (Math.random() > 0.5 ? 1 : -1);
    const fmtSign = (n: number) => (n >= 0 ? `(+${n})` : `(${n})`);
    
    switch (stageNum) {
      case 1: {
        // Stage 1: 부호가 같은 두 정수의 덧셈
        const sign = randSign();
        const a = randInt(2, 12);
        const b = randInt(2, 12);
        const valA = sign * a;
        const valB = sign * b;
        const ans = valA + valB;
        
        return {
          expression: `${fmtSign(valA)} + ${fmtSign(valB)}`,
          answer: String(ans),
          explanation: `부호가 같은 두 수의 덧셈은 두 수의 절대값의 합에 공통 부호를 붙입니다. 따라서 |${valA}| + |${valB}| = ${a} + ${b} = ${a + b}에 공통 부호 ${sign > 0 ? '+' : '-'}를 붙여 ${ans}가 됩니다.`,
        };
      }
      case 2: {
        // Stage 2: 부호가 다른 두 정수의 덧셈과 뺄셈
        const isSub = Math.random() > 0.5;
        if (!isSub) {
          // Addition, different signs
          const a = randInt(2, 15);
          const b = randInt(2, 15);
          const valA = a;
          const valB = -b;
          const order = Math.random() > 0.5;
          const expr = order ? `${fmtSign(valA)} + ${fmtSign(valB)}` : `${fmtSign(valB)} + ${fmtSign(valA)}`;
          const ans = valA + valB;
          const biggerAbs = a > b ? a : b;
          const biggerSign = a > b ? '+' : '-';
          return {
            expression: expr,
            answer: String(ans),
            explanation: `부호가 다른 두 수의 덧셈은 절대값이 큰 수에서 작은 수를 빼고, 절대값이 큰 수의 부호를 붙입니다. |${valA}|와 |${valB}| 중 절대값이 큰 쪽의 부호(${biggerSign})를 취해 ${ans}가 됩니다.`,
          };
        } else {
          // Subtraction
          const a = randInt(2, 12) * randSign();
          const b = randInt(2, 12) * randSign();
          const ans = a - b;
          return {
            expression: `${fmtSign(a)} - ${fmtSign(b)}`,
            answer: String(ans),
            explanation: `뺄셈은 빼는 수의 부호를 바꾸어 더합니다. 즉, a - b = a + (-b) 입니다. 따라서 ${fmtSign(a)} - ${fmtSign(b)} = ${fmtSign(a)} + ${fmtSign(-b)} = ${ans}가 됩니다.`,
          };
        }
      }
      case 3: {
        // Stage 3: 정수의 곱셈
        const a = randInt(2, 9) * randSign();
        const b = randInt(2, 9) * randSign();
        const ans = a * b;
        return {
          expression: `${fmtSign(a)} × ${fmtSign(b)}`,
          answer: String(ans),
          explanation: `곱하는 두 수의 부호가 같으면 (+), 다르면 (-) 부호를 붙이고 두 절대값의 곱을 구합니다. 부호: ${a > 0 === b > 0 ? '같으므로 (+)' : '다르므로 (-)'}, 결과: ${ans} 입니다.`,
        };
      }
      case 4: {
        // Stage 4: 정수의 나눗셈 (딱 나누어 떨어지게)
        const divisor = randInt(2, 9) * randSign();
        const quotient = randInt(2, 9) * randSign();
        const dividend = divisor * quotient;
        return {
          expression: `${fmtSign(dividend)} ÷ ${fmtSign(divisor)}`,
          answer: String(quotient),
          explanation: `나누는 두 수의 부호가 같으면 (+), 다르면 (-) 부호를 붙이고 두 절대값의 나눗셈을 구합니다. 결과: ${quotient} 입니다.`,
        };
      }
      case 5: {
        // Stage 5: 유리수의 덧셈과 뺄셈
        const isDecimal = Math.random() > 0.5;
        if (isDecimal) {
          // 소수 계산
          const a = (randInt(5, 20) / 10) * randSign();
          const b = (randInt(5, 20) / 10) * randSign();
          const isSub = Math.random() > 0.5;
          const ans = isSub ? a - b : a + b;
          const ansFmt = Math.round(ans * 10) / 10;
          const op = isSub ? '-' : '+';
          const expr = `${a >= 0 ? `(+${a.toFixed(1)})` : `(${a.toFixed(1)})`} ${op} ${b >= 0 ? `(+${b.toFixed(1)})` : `(${b.toFixed(1)})`}`;
          return {
            expression: expr,
            answer: String(ansFmt),
            explanation: `소수의 덧셈/뺄셈은 자릿수(소수점 위치)를 맞추어 계산합니다. 계산 결과는 ${ansFmt}입니다.`,
          };
        } else {
          // 분수 계산
          const dens = [2, 3, 4, 5, 6, 8];
          const d1 = dens[randInt(0, dens.length - 1)];
          const d2 = Math.random() > 0.4 ? d1 : dens[randInt(0, dens.length - 1)];
          const n1 = randInt(1, d1 * 2) * randSign();
          const n2 = randInt(1, d2 * 2) * randSign();
          const isSub = Math.random() > 0.5;
          
          const num = isSub ? (n1 * d2 - n2 * d1) : (n1 * d2 + n2 * d1);
          const den = d1 * d2;
          const [sNum, sDen] = simplifyFraction(num, den);
          const ansStr = sDen === 1 ? String(sNum) : `${sNum}/${sDen}`;
          
          const op = isSub ? '-' : '+';
          const expr = `(${n1 >= 0 ? '+' : ''}${n1}/${d1}) ${op} (${n2 >= 0 ? '+' : ''}${n2}/${d2})`;
          return {
            expression: expr,
            answer: ansStr,
            explanation: `분모가 다른 분수는 통분하여 분자끼리 연산합니다. (${n1*d2}/${den} ${op} ${n2*d1}/${den} = ${num}/${den}) 계산 후 약분하여 기약분수로 쓰면 ${ansStr}가 됩니다.`,
          };
        }
      }
      case 6: {
        // Stage 6: 유리수의 곱셈과 나눗셈
        const isDecimal = Math.random() > 0.5;
        if (isDecimal) {
          // 소수 연산
          const a = (randInt(2, 10) / 10) * randSign();
          const isDiv = Math.random() > 0.5;
          if (isDiv) {
            const ans = randInt(2, 5) * randSign();
            const b = Math.round((a / ans) * 100) / 100;
            const expr = `${a >= 0 ? `(+${a.toFixed(1)})` : `(${a.toFixed(1)})`} ÷ ${b >= 0 ? `(+${b})` : `(${b})`}`;
            return {
              expression: expr,
              answer: String(ans),
              explanation: `소수의 나눗셈은 자연수 나눗셈으로 바꾸거나 분수로 고쳐서 해결할 수 있습니다. 결과는 ${ans}입니다.`,
            };
          } else {
            const b = (randInt(2, 8) / 10) * randSign();
            const ans = Math.round((a * b) * 100) / 100;
            const expr = `${a >= 0 ? `(+${a.toFixed(1)})` : `(${a.toFixed(1)})`} × ${b >= 0 ? `(+${b.toFixed(1)})` : `(${b.toFixed(1)})`}`;
            return {
              expression: expr,
              answer: String(ans),
              explanation: `자연수끼리 곱한 뒤 소수 자릿수의 합만큼 소수점을 옮겨 계산합니다. 결과는 ${ans}입니다.`,
            };
          }
        } else {
          // 분수 연산
          const dens = [2, 3, 4, 5, 6];
          const d1 = dens[randInt(0, dens.length - 1)];
          const d2 = dens[randInt(0, dens.length - 1)];
          const n1 = randInt(1, d1 * 2) * randSign();
          const n2 = randInt(1, d2 * 2) * randSign();
          const isDiv = Math.random() > 0.5;
          
          let num = 0;
          let den = 1;
          let op = '×';
          if (isDiv) {
            num = n1 * d2;
            den = d1 * n2;
            op = '÷';
          } else {
            num = n1 * n2;
            den = d1 * d2;
          }
          
          const [sNum, sDen] = simplifyFraction(num, den);
          const ansStr = sDen === 1 ? String(sNum) : `${sNum}/${sDen}`;
          
          const expr = `(${n1 >= 0 ? '+' : ''}${n1}/${d1}) ${op} (${n2 >= 0 ? '+' : ''}${n2}/${d2})`;
          return {
            expression: expr,
            answer: ansStr,
            explanation: `분수의 곱셈은 분자는 분자끼리, 분모는 분모끼리 곱합니다. 나눗셈은 나누는 수의 역수를 곱합니다. 기약분수로 쓰면 ${ansStr}가 됩니다.`,
          };
        }
      }
      default: {
        // Stage 7+: 혼합 계산 (거듭제곱 포함)
        const types = ['mixed', 'power', 'bracket'];
        const chosen = types[randInt(0, types.length - 1)];
        
        if (chosen === 'power') {
          const base1 = randInt(2, 4) * randSign();
          const pow1 = randInt(2, 3);
          const val1 = Math.pow(base1, pow1);
          
          const base2 = randInt(2, 3) * randSign();
          const pow2 = 2;
          const val2 = Math.pow(base2, pow2);
          
          const isAdd = Math.random() > 0.5;
          const ans = isAdd ? val1 + val2 : val1 - val2;
          const op = isAdd ? '+' : '-';
          
          return {
            expression: `(${base1})^${pow1} ${op} (${base2})^${pow2}`,
            answer: String(ans),
            explanation: `거듭제곱을 최우선으로 해결합니다. (${base1})^${pow1} = ${val1}, (${base2})^${pow2} = ${val2} 이므로, 결과는 ${val1} ${op} ${val2} = ${ans}가 됩니다.`,
          };
        } else if (chosen === 'bracket') {
          // {a + b} * c
          const a = randInt(2, 8) * randSign();
          const b = randInt(2, 8) * randSign();
          const c = randInt(2, 5) * randSign();
          const inner = a + b;
          const ans = inner * c;
          
          return {
            expression: `{${fmtSign(a)} + ${fmtSign(b)}} × ${fmtSign(c)}`,
            answer: String(ans),
            explanation: `중괄호 안을 먼저 더하고 곱셈을 수행합니다. {${a} + (${b})} = ${inner} 이고, ${inner} × ${c} = ${ans} 가 됩니다.`,
          };
        } else {
          // a * b + c
          const a = randInt(2, 6) * randSign();
          const b = randInt(2, 6) * randSign();
          const c = randInt(2, 10) * randSign();
          const prod = a * b;
          const ans = prod + c;
          
          return {
            expression: `${fmtSign(a)} × ${fmtSign(b)} + ${fmtSign(c)}`,
            answer: String(ans),
            explanation: `곱셈을 덧셈보다 먼저 연산합니다. ${a} × (${b}) = ${prod} 이고,여기에 ${c}를 더하면 ${ans} 가 됩니다.`,
          };
        }
      }
    }
  };

  // Start new game
  const handleStartGame = () => {
    setStage(1);
    setScore(0);
    setLives(5);
    setFeedback({ type: null, message: "" });
    setHistory([]);
    setUserInput("");
    
    const firstQ = generateQuestion(1);
    setCurrentQuestion(firstQ);
    setGameState("PLAYING");
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  // Check user input answer
  const verifyAnswer = (input: string, q: Question): { isCorrect: boolean; needsSimplification: boolean } => {
    const cleanInput = input.replace(/\s+/g, "");
    const cleanCorrect = q.answer.replace(/\s+/g, "");
    
    if (cleanInput === cleanCorrect) {
      return { isCorrect: true, needsSimplification: false };
    }
    
    // Evaluate numeric equivalence to check for unsimplified fractions
    const parseValue = (str: string): number | null => {
      if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 2) {
          const num = parseFloat(parts[0]);
          const den = parseFloat(parts[1]);
          if (!isNaN(num) && !isNaN(den) && den !== 0) {
            return num / den;
          }
        }
        return null;
      }
      const val = parseFloat(str);
      return isNaN(val) ? null : val;
    };
    
    const userVal = parseValue(cleanInput);
    const correctVal = parseValue(cleanCorrect);
    
    if (userVal !== null && correctVal !== null && Math.abs(userVal - correctVal) < 1e-9) {
      if (cleanInput.includes('/') && cleanCorrect.includes('/')) {
        return { isCorrect: false, needsSimplification: true };
      }
      return { isCorrect: false, needsSimplification: true };
    }
    
    return { isCorrect: false, needsSimplification: false };
  };

  // Handle answer submission
  const handleSubmit = () => {
    if (!currentQuestion || feedback.type !== null) return;
    
    if (!userInput.trim()) {
      setFeedback({ type: "SIMPLIFY", message: "답을 입력해주세요!" });
      setTimeout(() => setFeedback({ type: null, message: "" }), 1500);
      return;
    }

    const { isCorrect, needsSimplification } = verifyAnswer(userInput, currentQuestion);

    if (needsSimplification) {
      setFeedback({ 
        type: "SIMPLIFY", 
        message: "크기는 맞지만 더 간단한 기약분수 형태로 써야 합니다! (예: 2/4 대신 1/2)" 
      });
      setTimeout(() => setFeedback({ type: null, message: "" }), 3000);
      return;
    }

    if (isCorrect) {
      const addedPoints = stage * 10;
      const newScore = score + addedPoints;
      setScore(newScore);
      if (newScore > highScore) {
        setHighScore(newScore);
      }

      setFeedback({
        type: "CORRECT",
        message: `정답입니다! +${addedPoints}점 획득 🎉`
      });

      setHistory(prev => [
        { question: currentQuestion.expression, answer: currentQuestion.answer, userAns: userInput, isCorrect: true },
        ...prev
      ]);

      setTimeout(() => {
        setStage(prev => {
          const nextStage = prev + 1;
          const nextQ = generateQuestion(nextStage);
          setCurrentQuestion(nextQ);
          return nextStage;
        });
        setUserInput("");
        setFeedback({ type: null, message: "" });
        setTimeout(() => inputRef.current?.focus(), 50);
      }, 1500);

    } else {
      const nextLives = lives - 1;
      setLives(nextLives);

      setFeedback({
        type: "INCORRECT",
        message: `틀렸습니다! 정답은 [ ${currentQuestion.answer} ] 입니다. 😢`
      });

      setHistory(prev => [
        { question: currentQuestion.expression, answer: currentQuestion.answer, userAns: userInput, isCorrect: false },
        ...prev
      ]);

      setTimeout(() => {
        if (nextLives <= 0) {
          setGameState("GAMEOVER");
        } else {
          // Restart at stage 1
          setStage(1);
          setScore(0);
          setUserInput("");
          setFeedback({ type: null, message: "" });
          const nextQ = generateQuestion(1);
          setCurrentQuestion(nextQ);
          setTimeout(() => inputRef.current?.focus(), 50);
        }
      }, 3500);
    }
  };

  // Keyboard press helper
  const handleKeypadPress = (key: string) => {
    if (gameState !== "PLAYING" || feedback.type !== null) return;
    
    if (key === "C") {
      setUserInput("");
    } else if (key === "⌫") {
      setUserInput(prev => prev.slice(0, -1));
    } else {
      setUserInput(prev => {
        if (key === "." && prev.includes(".")) return prev;
        if (key === "/" && prev.includes("/")) return prev;
        if (key === "-") {
          if (prev === "") return "-";
          if (prev.endsWith("/")) return prev + "-";
          return prev;
        }
        return prev + key;
      });
    }
    inputRef.current?.focus();
  };

  // Fetch leaderboard
  const loadLeaderboard = async () => {
    setIsLoadingRank(true);
    try {
      const { data, error } = await supabase
        .from("math_game_rankings")
        .select("*")
        .order("score", { ascending: false })
        .limit(10);
      
      if (error) throw error;
      setLeaderboard(data || []);
    } catch (err) {
      console.error("Leaderboard fetch error, trying local storage:", err);
      const local = localStorage.getItem("math_game_rankings");
      if (local) {
        setLeaderboard(JSON.parse(local).sort((a: any, b: any) => b.score - a.score).slice(0, 10));
      }
    } finally {
      setIsLoadingRank(false);
    }
  };

  // Submit rank score
  const handleRegisterRanking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;

    setIsSubmitting(true);
    try {
      // 1. Submit to Supabase
      const { error } = await supabase
        .from("math_game_rankings")
        .insert([{ 
          name: nickname.trim(), 
          score: highScore, 
          max_stage: stage 
        }]);

      if (error) throw error;

      // 2. Local storage sync
      const local = localStorage.getItem("math_game_rankings");
      const localData = local ? JSON.parse(local) : [];
      localData.push({ 
        name: nickname.trim(), 
        score: highScore, 
        max_stage: stage, 
        created_at: new Date().toISOString() 
      });
      localStorage.setItem("math_game_rankings", JSON.stringify(localData));

      setNickname("");
      await loadLeaderboard();
      setGameState("RANKING");
    } catch (err) {
      console.error("Leaderboard submit error, saving locally:", err);
      
      const local = localStorage.getItem("math_game_rankings");
      const localData = local ? JSON.parse(local) : [];
      localData.push({ 
        name: nickname.trim(), 
        score: highScore, 
        max_stage: stage, 
        created_at: new Date().toISOString() 
      });
      localStorage.setItem("math_game_rankings", JSON.stringify(localData));

      setNickname("");
      await loadLeaderboard();
      setGameState("RANKING");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== "PLAYING") return;
      if (e.key === "Enter") {
        handleSubmit();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [userInput, currentQuestion, gameState, feedback.type]);

  // Load rankings on load
  useEffect(() => {
    loadLeaderboard();
  }, []);

  // Format power representation (e.g. ^2 to <sup>2</sup>) for display
  const renderMathExpr = (expr: string) => {
    if (expr.includes("^")) {
      const parts = expr.split("^");
      return (
        <span className="font-serif tracking-wide text-4xl sm:text-5xl font-extrabold text-white">
          {parts[0]}
          <sup className="text-xl sm:text-2xl text-indigo-400 font-sans ml-1 font-semibold">{parts[1]}</sup>
        </span>
      );
    }
    return <span className="font-serif tracking-wide text-4xl sm:text-5xl font-extrabold text-white">{expr}</span>;
  };

  return (
    <div className="relative min-h-[calc(100vh-8rem)] w-full flex flex-col items-center justify-center px-4 py-8 overflow-hidden bg-zinc-950 text-zinc-100 select-none">
      
      {/* Dynamic Glowing Blobs for Neon Arcade Atmosphere */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none animate-pulse duration-5000" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-600/5 rounded-full blur-3xl pointer-events-none" />

      {/* LOBBY STATE */}
      {gameState === "LOBBY" && (
        <div className="relative z-10 w-full max-w-2xl bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col items-center text-center">
          {!isSupabaseConfigured && (
            <div className="w-full text-center text-xs text-amber-500/80 bg-amber-950/20 border border-amber-500/10 py-1.5 px-4 rounded-xl mb-4">
              ⚠️ Supabase 환경 변수가 설정되지 않아 데모 모드(로컬 저장소 사용)로 작동 중입니다. Vercel 환경 변수에 설정하면 실시간 글로벌 랭킹이 연동됩니다.
            </div>
          )}
          <span className="px-3.5 py-1 rounded-full text-xs font-semibold bg-indigo-900/40 text-indigo-300 border border-indigo-500/20 mb-6 tracking-wide">
            ⚡ 중학 1학년 수학: 정수와 유리수 사칙연산
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-6">
            정수와 유리수
            <span className="block mt-2 bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              사칙연산 아케이드
            </span>
          </h1>
          <p className="max-w-md text-zinc-400 text-sm sm:text-base mb-8 leading-relaxed">
            점점 더 어려워지는 단계를 격파하고 기록을 세워보세요!
            틀릴 때마다 처음 단계로 돌아갑니다. 단 5개의 목숨으로 어디까지 갈 수 있을까요?
          </p>

          {/* Rules Overview */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 text-left text-xs sm:text-sm">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <span className="text-xl mb-1.5 block">❤️</span>
              <h3 className="font-bold text-zinc-200 mb-1">목숨 5개</h3>
              <p className="text-zinc-500">틀리면 1개씩 감소하며, 5개 모두 닳으면 게임이 끝납니다.</p>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <span className="text-xl mb-1.5 block">🔄</span>
              <h3 className="font-bold text-zinc-200 mb-1">틀리면 처음으로</h3>
              <p className="text-zinc-500">답안 입력 기회는 1번! 틀리면 1단계로 복귀하고 점수는 리셋됩니다.</p>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <span className="text-xl mb-1.5 block">🎯</span>
              <h3 className="font-bold text-zinc-200 mb-1">기약분수 필수</h3>
              <p className="text-zinc-500">유리수 답안이 분수인 경우 반드시 약분된 기약분수로 적어야 정답 처리됩니다.</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 font-bold text-lg text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-indigo-500/20 hover:scale-102 active:scale-98 rounded-2xl shadow-xl transition-all cursor-pointer"
            >
              게임 시작하기 🎮
            </button>
            <button
              onClick={() => {
                loadLeaderboard();
                setGameState("RANKING");
              }}
              className="w-full sm:w-auto px-8 py-4 font-bold text-zinc-300 bg-zinc-850 hover:bg-zinc-800 border border-zinc-800 rounded-2xl transition-all cursor-pointer"
            >
              순위표 보기 🏆
            </button>
          </div>
        </div>
      )}

      {/* PLAYING STATE */}
      {gameState === "PLAYING" && currentQuestion && (
        <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Game Play Board (2 cols wide on desktop) */}
          <div className="lg:col-span-2 bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col justify-between">
            
            {/* Header: Stage, Hearts, Score */}
            <div className="flex items-center justify-between border-b border-zinc-800/50 pb-4 mb-6">
              <div className="flex flex-col">
                <span className="text-xs text-indigo-400 font-bold tracking-wider">STAGE</span>
                <span className="text-2xl font-black text-white">{stage}단계</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-xs text-zinc-500 font-bold tracking-wider mb-1">LIVES</span>
                <div className="flex gap-1">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className="text-xl sm:text-2xl transition-all duration-300">
                      {i < lives ? "❤️" : "🖤"}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs text-purple-400 font-bold tracking-wider font-mono">SCORE</span>
                <span className="text-2xl font-black text-white font-mono">{score}점</span>
              </div>
            </div>

            {/* High Score Banner */}
            {highScore > 0 && (
              <div className="text-center text-xs font-semibold text-pink-400/80 bg-pink-950/20 border border-pink-500/10 py-1.5 px-4 rounded-xl mb-6">
                🏆 이번 세션 최고 점수: <span className="font-mono">{highScore}점</span>
              </div>
            )}

            {/* Question Card */}
            <div className="bg-zinc-950/70 border border-zinc-800 rounded-2xl p-8 sm:p-12 mb-6 flex flex-col items-center justify-center min-h-[160px] text-center shadow-inner relative">
              <span className="absolute top-3 left-4 text-xs font-bold text-zinc-600">계산하세요</span>
              <div className="my-2">
                {renderMathExpr(currentQuestion.expression)}
              </div>
            </div>

            {/* Feedback Alert banner */}
            {feedback.type && (
              <div className={`p-4 rounded-2xl mb-6 text-sm font-bold text-center border animate-bounce ${
                feedback.type === "CORRECT" 
                  ? "bg-emerald-950/40 text-emerald-400 border-emerald-500/20" 
                  : feedback.type === "INCORRECT" 
                  ? "bg-red-950/40 text-red-400 border-red-500/20"
                  : "bg-amber-950/40 text-amber-400 border-amber-500/20"
              }`}>
                {feedback.message}
                {feedback.type === "INCORRECT" && (
                  <p className="mt-2 text-xs text-zinc-400 font-normal leading-relaxed text-left max-w-md mx-auto p-2 bg-zinc-950/50 rounded-lg">
                    💡 해설: {currentQuestion.explanation}
                  </p>
                )}
              </div>
            )}

            {/* Answer Input */}
            <div className="flex gap-3 mb-6 relative">
              <input
                ref={inputRef}
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                disabled={feedback.type !== null}
                placeholder="답안을 입력하세요 (예: -5 또는 -1/2)"
                className="flex-1 px-5 py-4 bg-zinc-950 border border-zinc-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 rounded-2xl text-lg font-mono text-center tracking-wide focus:outline-none transition-all placeholder:text-zinc-600"
              />
              <button
                onClick={handleSubmit}
                disabled={feedback.type !== null}
                className="px-8 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-bold rounded-2xl shadow-lg hover:shadow-indigo-500/10 active:scale-95 transition-all text-white cursor-pointer"
              >
                제출
              </button>
            </div>

            {/* Virtual Keypad for Mobile accessibility */}
            <div className="grid grid-cols-5 gap-2 mt-2">
              {["1", "2", "3", "⌫", "C"].map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  disabled={feedback.type !== null}
                  className={`py-3 text-base font-bold rounded-xl active:scale-95 transition-all cursor-pointer ${
                    key === "⌫" 
                      ? "bg-red-950/30 hover:bg-red-950/50 text-red-400 border border-red-500/10" 
                      : key === "C"
                      ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                      : "bg-zinc-850 hover:bg-zinc-800 text-white"
                  }`}
                >
                  {key}
                </button>
              ))}
              {["4", "5", "6", "-", "/"].map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  disabled={feedback.type !== null}
                  className={`py-3 text-base font-bold rounded-xl active:scale-95 transition-all cursor-pointer ${
                    key === "-" || key === "/"
                      ? "bg-indigo-950/40 hover:bg-indigo-950/60 text-indigo-400 border border-indigo-500/10 font-black"
                      : "bg-zinc-850 hover:bg-zinc-800 text-white"
                  }`}
                >
                  {key}
                </button>
              ))}
              {["7", "8", "9", "0", "."].map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  disabled={feedback.type !== null}
                  className="py-3 text-base font-bold rounded-xl bg-zinc-850 hover:bg-zinc-800 text-white active:scale-95 transition-all cursor-pointer"
                >
                  {key}
                </button>
              ))}
            </div>

            <div className="mt-4 text-center">
              <p className="text-[11px] text-zinc-500">
                키보드의 숫자 키, 마이너스(-) 키 및 슬래시(/) 키로도 입력하실 수 있습니다.
              </p>
            </div>

          </div>

          {/* Right Sidebar: Progress logs */}
          <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 shadow-2xl flex flex-col h-[400px] lg:h-auto overflow-hidden">
            <h3 className="text-sm font-bold text-zinc-300 mb-4 flex items-center gap-1.5 border-b border-zinc-800/50 pb-2">
              📝 내 플레이 기록
            </h3>
            
            {history.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-zinc-600 text-xs">
                <span>아직 기록이 없습니다.</span>
                <span className="mt-1">문제를 풀면 이곳에 채점표가 채워집니다.</span>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1.5 scrollbar-thin scrollbar-thumb-zinc-800">
                {history.map((item, idx) => (
                  <div 
                    key={idx} 
                    className={`p-3 rounded-xl text-xs flex justify-between items-center border ${
                      item.isCorrect 
                        ? "bg-emerald-950/20 text-emerald-400 border-emerald-500/10" 
                        : "bg-red-950/20 text-red-400 border-red-500/10"
                    }`}
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-semibold text-zinc-300">식: {item.question}</span>
                      <span className="text-[10px] text-zinc-500">
                        내가 입력한 답: <strong className="font-mono text-zinc-300">{item.userAns}</strong>
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="font-bold">{item.isCorrect ? "✅ 정답" : "❌ 오답"}</span>
                      <span className="text-[10px] text-zinc-500">답: {item.answer}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

      {/* GAMEOVER STATE */}
      {gameState === "GAMEOVER" && (
        <div className="relative z-10 w-full max-w-md bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col items-center text-center">
          <span className="text-5xl mb-4">💀</span>
          <h2 className="text-3xl font-black tracking-tight text-white mb-2">GAME OVER</h2>
          <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
            모든 목숨을 소진하셨습니다. 정수와 유리수 사칙연산을 정복하는 날까지 포기하지 마세요!
          </p>

          <div className="w-full bg-zinc-950/70 border border-zinc-800 rounded-2xl p-5 mb-6 text-left space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-400">최종 점수</span>
              <span className="text-xl font-bold text-white font-mono">{highScore} 점</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-400">최대 도달 레벨</span>
              <span className="text-lg font-bold text-white">{stage} 단계</span>
            </div>
          </div>

          {/* Leaderboard Submission Form */}
          <form onSubmit={handleRegisterRanking} className="w-full border-t border-zinc-800/50 pt-6">
            <h3 className="text-sm font-bold text-zinc-300 mb-3 text-left">
              🏆 명예의 전당 랭킹 등록
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={10}
                required
                placeholder="닉네임 입력 (최대 10자)"
                className="flex-1 px-4 py-3 bg-zinc-950 border border-zinc-855 text-sm rounded-xl focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSubmitting || !nickname.trim()}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-bold rounded-xl transition-all text-white cursor-pointer"
              >
                {isSubmitting ? "등록 중..." : "등록"}
              </button>
            </div>
            <p className="text-[10px] text-zinc-500 mt-2 text-left">
              * 등록하면 실시간 순위표에서 즉시 확인할 수 있습니다.
            </p>
          </form>

          <div className="flex gap-3 w-full mt-6">
            <button
              onClick={handleStartGame}
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-sm font-bold rounded-xl transition-all text-white cursor-pointer"
            >
              다시 도전하기 🔄
            </button>
            <button
              onClick={() => {
                loadLeaderboard();
                setGameState("LOBBY");
              }}
              className="px-5 py-3 bg-zinc-800 hover:bg-zinc-700 text-sm font-bold rounded-xl text-zinc-300 transition-all cursor-pointer"
            >
              로비로
            </button>
          </div>
        </div>
      )}

      {/* RANKING STATE */}
      {gameState === "RANKING" && (
        <div className="relative z-10 w-full max-w-2xl bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col items-center">
          {!isSupabaseConfigured && (
            <div className="w-full text-center text-xs text-amber-500/80 bg-amber-950/20 border border-amber-500/10 py-1.5 px-4 rounded-xl mb-4">
              ⚠️ 현재 브라우저의 로컬 저장소(localStorage) 순위표를 조회하고 있습니다.
            </div>
          )}
          
          <h2 className="text-3xl font-black text-white mb-2 tracking-tight flex items-center gap-2">
            🏆 명예의 전당 (Top 10)
          </h2>
          <p className="text-zinc-500 text-xs sm:text-sm mb-6">
            최고 점수를 기록한 명석한 학생들의 랭킹보드입니다!
          </p>

          {/* Rankings Table */}
          <div className="w-full bg-zinc-950/70 border border-zinc-800 rounded-2xl overflow-hidden mb-6">
            {isLoadingRank ? (
              <div className="py-20 flex flex-col items-center justify-center text-zinc-500 text-sm gap-2">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <span>순위 불러오는 중...</span>
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="py-20 text-center text-zinc-600 text-sm">
                등록된 랭킹 기록이 없습니다. 첫 주자가 되어 보세요!
              </div>
            ) : (
              <div className="divide-y divide-zinc-900">
                {leaderboard.map((item, idx) => {
                  const isTop3 = idx < 3;
                  const trophy = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : "";
                  return (
                    <div 
                      key={item.id || idx} 
                      className={`px-6 py-4 flex items-center justify-between text-sm transition-colors ${
                        idx === 0 
                          ? "bg-amber-500/5" 
                          : idx === 1 
                          ? "bg-slate-400/5" 
                          : idx === 2 
                          ? "bg-amber-700/5" 
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-6 text-center font-bold font-mono ${
                          isTop3 ? "text-lg text-amber-400" : "text-zinc-500"
                        }`}>
                          {isTop3 ? trophy : idx + 1}
                        </span>
                        <span className={`font-semibold ${isTop3 ? "text-white" : "text-zinc-300"}`}>
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-5 font-mono">
                        <span className="text-xs text-zinc-500">{item.max_stage}단계 도달</span>
                        <span className="font-extrabold text-indigo-400">{item.score}점</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex gap-4 w-full justify-center">
            <button
              onClick={handleStartGame}
              className="flex-1 sm:flex-initial px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl text-sm transition-all text-white cursor-pointer"
            >
              새 게임 시작하기 🎮
            </button>
            <button
              onClick={() => setGameState("LOBBY")}
              className="px-6 py-3.5 bg-zinc-800 hover:bg-zinc-700 font-bold rounded-xl text-sm text-zinc-300 transition-all cursor-pointer"
            >
              처음 화면으로 🏠
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
