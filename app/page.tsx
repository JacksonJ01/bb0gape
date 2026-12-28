"use client";

import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { QUESTION_CATEGORIES } from "./data/questions";
import { questionId, supabase } from "./lib/supabaseClient";

type Answer = { questionId: string; userId: string; answer: string; updatedAt: string };
type Access = "loading" | "allowed" | "denied" | "error";

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [access, setAccess] = useState<Access>("loading");
  const [accessOwner, setAccessOwner] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [rows, setRows] = useState<Answer[]>([]);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const userId = session?.user.id;
  const category = QUESTION_CATEGORIES[categoryIndex];
  const question = category.questions[questionIndex];
  const id = questionId(category.name, questionIndex, question);
  const ownAnswer = rows.find((row) => row.questionId === id && row.userId === userId);
  const partnerAnswer = rows.find((row) => row.questionId === id && row.userId !== userId);
  const ownByQuestion = useMemo(
    () => new Map(rows.filter((row) => row.userId === userId).map((row) => [row.questionId, row.answer])),
    [rows, userId],
  );
  const count = category.questions.filter((item, index) => ownByQuestion.has(questionId(category.name, index, item))).length;

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const { data: subscription } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    const owner = userId;
    let cancelled = false;
    async function load() {
      const { data: allowed, error: accessError } = await client.from("bbQuestions").select("id").limit(1);
      if (cancelled) return;
      if (accessError) { setAccessOwner(owner); setAccess("error"); return; }
      if (!allowed?.length) { setAccessOwner(owner); setAccess("denied"); return; }
      const { data, error } = await client.from("bbAnswers").select("questionId,userId,answer,updatedAt");
      if (cancelled) return;
      if (error) { setAccessOwner(owner); setAccess("error"); return; }
      setRows(data as Answer[]);
      setDraft("");
      setSaveMessage("");
      setAccessOwner(owner);
      setAccess("allowed");
    }
    void load();
    return () => { cancelled = true; };
  }, [userId]);

  async function signInWithGoogle() {
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setNotice("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/",
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) setNotice("Google sign-in is unavailable. Please try again.");
    } catch {
      setNotice("Connection failed. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function authenticate(createAccount: boolean) {
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setNotice("");
    try {
      const credentials = { email: email.trim(), password };
      const response = createAccount
        ? await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin + "/" } })
        : await supabase.auth.signInWithPassword(credentials);
      if (response.error) {
        setNotice(createAccount ? "Could not create your account. Check your email and password or try signing in." : "Sign-in failed. Check your credentials and try again.");
      } else {
        setPassword("");
        if (createAccount && !response.data.session) setNotice("Check your email if confirmation is required, then sign in here.");
      }
    } catch {
      setNotice("Connection failed. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    if (!supabase || saving) return;
    const { error } = await supabase.auth.signOut();
    if (error) { setNotice("Couldn't sign out. Please retry."); return; }
    setSession(null); setAccessOwner(null); setAccess("loading"); setRows([]); setDraft(""); setSaveMessage("");
    setNotice("");
  }

  function selectQuestion(nextCategory: number, nextQuestion: number) {
    const target = QUESTION_CATEGORIES[nextCategory];
    const targetId = questionId(target.name, nextQuestion, target.questions[nextQuestion]);
    setCategoryIndex(nextCategory);
    setQuestionIndex(nextQuestion);
    setDraft(ownByQuestion.get(targetId) ?? "");
    setSaveMessage("");
  }

  async function refreshAnswers() {
    if (!supabase || !userId || access !== "allowed" || accessOwner !== userId || saving) return;
    const { data, error } = await supabase.from("bbAnswers").select("questionId,userId,answer,updatedAt");
    if (error) { setSaveMessage("Couldn't refresh; your draft is unchanged."); return; }
    setRows(data as Answer[]);
    setSaveMessage("Refreshed shared answers.");
  }

  async function submitAnswer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !userId || access !== "allowed" || accessOwner !== userId || saving || !draft.trim()) return;
    const text = draft.trim();
    setSaving(true); setSaveMessage("Saving…");
    try {
      const { data, error } = await supabase.from("bbAnswers").upsert(
        { questionId: id, userId, answer: text },
        { onConflict: "questionId,userId" },
      ).select("questionId,userId,answer,updatedAt").single();
      if (error || !data) { setSaveMessage("Could not save. Your draft is still here; please retry."); return; }
      setRows((previous) => [...previous.filter((row) => !(row.questionId === id && row.userId === userId)), data as Answer]);
      setDraft(text); setSaveMessage("Submitted and shared with your partner.");
    } catch {
      setSaveMessage("Connection failed. Your draft is still here.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10 text-[#592841]">
      <header className="mb-8 rounded-3xl border border-rose-100 bg-white/80 px-6 py-10 text-center shadow-lg">
        <p className="text-4xl" aria-hidden="true">💕</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#842452] sm:text-5xl">Made for You</h1>
        <p className="mt-4 text-lg">A little space for honest questions, reflection, and growing together.</p>
      </header>

      {!supabase ? <p className="rounded-2xl bg-white p-5" role="status">Shared answers are not configured yet. No answers are uploaded.</p> :
       !ready ? <p className="rounded-2xl bg-white p-5" role="status">Checking your session…</p> :
       !session ? (
        <section className="mx-auto max-w-lg rounded-3xl bg-white p-6 shadow">
          <h2 className="text-2xl font-bold">Your private journal</h2>
          <p className="my-3">Sign in separately. Shared submissions are visible only to the two authorized members.</p>
          <button type="button" disabled={authBusy} onClick={() => void signInWithGoogle()} className="w-full rounded-full bg-[#842452] px-5 py-3 font-semibold text-white disabled:opacity-50">Continue with Google</button>
          <p className="mt-3 text-sm">Choose the Google account authorized for this journal.</p>
          <details className="mt-5">
            <summary className="cursor-pointer font-semibold">Other sign-in options</summary>
            <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); void authenticate(false); }}>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="rounded-lg border border-rose-300 p-3" />
              <label htmlFor="password">Password</label>
              <input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} className="rounded-lg border border-rose-300 p-3" />
              <button type="submit" disabled={authBusy} className="rounded-full bg-[#842452] px-5 py-3 font-semibold text-white disabled:opacity-50">Sign in</button>
              <button type="button" disabled={authBusy || !email.includes("@") || password.length < 8} onClick={() => void authenticate(true)} className="rounded-full border border-rose-300 px-5 py-3 font-semibold disabled:opacity-50">Create your account</button>
            </form>
          </details>
          <p className="mt-3" role="status">{notice}</p>
        </section>
       ) : (
        <section id="questions" className="rounded-3xl border border-rose-100 bg-white/90 p-5 shadow sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-[#842452]">Our questions</h2>
            <button onClick={() => void signOut()} disabled={saving} className="rounded-full border border-rose-300 px-4 py-2">Sign out</button>
          </div>
          {accessOwner !== userId || access === "loading" ? <p role="status">Checking your private access…</p> :
           access === "denied" ? <p role="status">This account has not been authorized for this journal. Use the email designated by the journal owner.</p> :
           access === "error" ? <p role="alert">The database is unavailable. Reload and try again; nothing has been submitted.</p> :
          <>
            <p className="mb-4">{count}/{category.questions.length} answered in this category.</p>
            <label htmlFor="category">Choose a category</label>
            <select id="category" value={categoryIndex} disabled={saving} onChange={(event) => selectQuestion(Number(event.target.value), 0)} className="my-2 block w-full rounded-lg border border-rose-300 bg-white p-3">
              {QUESTION_CATEGORIES.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}
            </select>
            <label htmlFor="question">Choose a question</label>
            <select id="question" value={questionIndex} disabled={saving} onChange={(event) => selectQuestion(categoryIndex, Number(event.target.value))} className="my-2 block w-full rounded-lg border border-rose-300 bg-white p-3">
              {category.questions.map((item, index) => <option key={questionId(category.name, index, item)} value={index}>{index + 1}. {item}</option>)}
            </select>
            <h3 className="my-5 text-xl font-semibold">{question}</h3>
            <form onSubmit={submitAnswer} className="grid gap-3 rounded-2xl bg-rose-50 p-5">
              <label htmlFor="answer">Your private draft</label>
              <p className="text-sm">Your partner only sees it after you submit. Drafts stay in this session.</p>
              <textarea id="answer" rows={5} maxLength={10000} value={draft} disabled={saving} onChange={(event) => { setDraft(event.target.value); setSaveMessage(""); }} required placeholder="Write what is on your mind…" className="rounded-lg border border-rose-300 bg-white p-3" />
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={saving || !draft.trim()} className="rounded-full bg-[#842452] px-5 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Share answer"}</button>
                <button type="button" disabled={saving} onClick={() => setDraft(ownAnswer?.answer ?? "")} className="rounded-full border border-rose-300 px-4 py-2">Restore submitted answer</button>
              </div>
              <p role="status">{saveMessage}</p>
            </form>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-rose-200 p-4"><h3 className="font-bold">Your submitted answer</h3><p className="mt-3 whitespace-pre-wrap break-words">{ownAnswer?.answer ?? "Not submitted yet."}</p></article>
              <article className="rounded-2xl border border-rose-200 p-4"><h3 className="font-bold">Partner’s submitted answer</h3><p className="mt-3 whitespace-pre-wrap break-words">{partnerAnswer?.answer ?? "Not submitted yet."}</p></article>
            </div>
            <button type="button" disabled={saving} onClick={() => void refreshAnswers()} className="mt-4 rounded-full border border-rose-300 px-4 py-2">Refresh shared answers</button>
          </>}
        </section>
       )}
      <footer id="about" className="mt-6 text-center text-sm">Bb0gape • Together, one question at a time.</footer>
    </main>
  );
}
