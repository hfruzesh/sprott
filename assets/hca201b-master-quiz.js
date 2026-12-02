"use strict";

const bank = HCA201B_QUESTIONS;
const topics = [...new Set(bank.map(question => question.topic))];
const requiredGuide = "Day 3 Master Study Guide · Mandatory Exam Priority Edition";
const requiredIds = bank
  .map((question, id) => ({ item: question.requiredItem, id }))
  .filter(entry => entry.item)
  .sort((first, second) => first.item - second.item)
  .map(entry => entry.id);
const answerLetters = ["A", "B", "C", "D"];
const storageKey = "sprott-hca201b-master-quiz-v1";
const get = id => document.getElementById(id);
const setup = get("setup");
const quiz = get("quiz");
const results = get("results");
const topicFilter = get("topic-filter");
const priorityFilter = get("priority");
const lengthFilter = get("length");
const choices = get("choices");
const feedback = get("feedback");
const quizHeading = get("question");
const next = get("next");
const skip = get("skip");
let session = loadSession();

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.items) || !saved.items.length ||
        !Number.isInteger(saved.position) || saved.position < 0 || saved.position > saved.items.length) return null;
    const valid = saved.items.every((item, index) =>
      Number.isInteger(item.id) && bank[item.id] &&
      Array.isArray(item.order) && item.order.length === 4 && new Set(item.order).size === 4 &&
      item.order.every(option => Number.isInteger(option) && option >= 0 && option <= 3) &&
      (item.answer === undefined ? index >= saved.position :
        index <= saved.position && Number.isInteger(item.answer) && item.answer >= -1 && item.answer <= 3)
    );
    return valid ? saved : null;
  } catch {
    return null;
  }
}

function saveSession() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(session));
  } catch {
    // Practice still works when browser storage is unavailable.
  }
}

function show(panel, heading) {
  for (const section of [setup, quiz, results]) section.hidden = section !== panel;
  if (heading) heading.focus();
}

function eligibleQuestions() {
  return bank.map((question, id) => ({ question, id })).filter(({ question }) =>
    (!topicFilter.value || question.topic === topicFilter.value) &&
    (!priorityFilter.checked || question.priority)
  );
}

function updateSetup() {
  const count = eligibleQuestions().length;
  get("available").textContent = count + (count === 1 ? " matching question" : " matching questions");
  get("start").disabled = count === 0;
  get("start").textContent = session ? "Start new practice" : "Start practice";
  get("resume").hidden = !session;
  get("resume").textContent = session && session.position === session.items.length ? "View last results" : "Resume saved session";
}

function startSession(ids) {
  session = {
    position: 0,
    items: ids.map(id => ({ id, order: shuffle([0, 1, 2, 3]) }))
  };
  saveSession();
  renderQuestion();
}

function sourceLine(question) {
  const pages = question.requiredPages ?? question.pages;
  const label = /^[0-9]+$/.test(pages) ? " · p. " : " · pp. ";
  if (question.requiredItem) {
    return requiredGuide + " · Item " + question.requiredItem + label + pages;
  }
  return question.guide + label + pages;
}

function appendText(parent, tag, value, className = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  parent.append(element);
  return element;
}

function currentScore() {
  return session.items.filter(item => item.answer === 0).length;
}

function updateProgress() {
  const answered = session.items.filter(item => item.answer !== undefined).length;
  get("progress").max = session.items.length;
  get("progress").value = answered;
  get("live-score").textContent = "Score " + currentScore() + " / " + answered;
}

function renderQuestion() {
  const item = session.items[session.position];
  const question = bank[item.id];
  get("counter").textContent = "Question " + (session.position + 1) + " of " + session.items.length;
  const priorityLabel = question.requiredItem ? " · Required item " + question.requiredItem :
    question.priority ? " · Course priority" : "";
  get("topic").textContent = question.topic + priorityLabel;
  quizHeading.textContent = question.question;
  choices.replaceChildren();
  feedback.replaceChildren();
  next.hidden = true;
  skip.hidden = false;

  for (const [position, option] of item.order.entries()) {
    const choice = appendText(choices, "button", answerLetters[position] + ". " + question.options[option], "choice");
    choice.type = "button";
    choice.addEventListener("click", () => grade(option));
  }

  show(quiz, quizHeading);
  updateProgress();
  if (item.answer !== undefined) revealAnswer(false);
}

function grade(answer) {
  const item = session.items[session.position];
  if (item.answer !== undefined) return;
  item.answer = answer;
  saveSession();
  updateProgress();
  revealAnswer(true);
}

function revealAnswer(moveFocus) {
  const item = session.items[session.position];
  const question = bank[item.id];
  for (const [position, option] of item.order.entries()) {
    const choice = choices.children[position];
    choice.setAttribute("aria-disabled", "true");
    choice.tabIndex = -1;
    if (option === 0) choice.classList.add("correct");
    if (item.answer === option && option !== 0) choice.classList.add("incorrect");
  }
  const outcome = item.answer === 0 ? "Correct" : item.answer === -1 ? "Skipped" : "Incorrect";
  const correct = item.answer === 0 ? "" : " · " + question.options[0];
  appendText(feedback, "p", outcome + correct);
  appendText(feedback, "p", question.explanation);
  appendText(feedback, "p", sourceLine(question), "source");
  skip.hidden = true;
  next.textContent = session.position + 1 === session.items.length ? "See results" : "Next question";
  next.hidden = false;
  if (moveFocus) next.focus();
}

function missedItems() {
  return session.items.filter(item => item.answer !== 0);
}

function renderResults() {
  const total = session.items.length;
  const correct = currentScore();
  const skipped = session.items.filter(item => item.answer === -1).length;
  const missed = missedItems();
  get("result-score").textContent = Math.round(100 * correct / total) + "%";
  get("result-summary").textContent = correct + " of " + total + " correct · " +
    (missed.length - skipped) + " incorrect · " + skipped + " skipped";
  get("retry").hidden = missed.length === 0;

  const breakdown = get("breakdown");
  breakdown.replaceChildren();
  appendText(breakdown, "h3", "Score by topic");
  const table = appendText(breakdown, "table", "");
  const headers = table.createTHead().insertRow();
  appendText(headers, "th", "Topic").scope = "col";
  appendText(headers, "th", "Correct").scope = "col";
  const body = table.createTBody();
  for (const topic of topics) {
    const items = session.items.filter(item => bank[item.id].topic === topic);
    if (!items.length) continue;
    const row = body.insertRow();
    appendText(row, "th", topic).scope = "row";
    appendText(row, "td", items.filter(item => item.answer === 0).length + " / " + items.length);
  }

  const review = get("review");
  review.replaceChildren();
  if (missed.length) appendText(review, "h3", "Review missed questions");
  for (const item of missed) {
    const question = bank[item.id];
    const detail = appendText(review, "details", "", "review-item");
    appendText(detail, "summary", question.question);
    appendText(detail, "p", item.answer === -1 ? "Skipped" : "Your answer · " + question.options[item.answer]);
    appendText(detail, "p", "Correct answer · " + question.options[0]);
    appendText(detail, "p", question.explanation);
    appendText(detail, "p", sourceLine(question), "source");
  }
  show(results, get("result-title"));
}

function returnToSetup() {
  updateSetup();
  show(setup, get("setup-title"));
}

for (const topic of topics) {
  const option = appendText(topicFilter, "option", topic);
  option.value = topic;
}
get("bank-count").textContent = bank.length;
topicFilter.addEventListener("change", updateSetup);
priorityFilter.addEventListener("change", updateSetup);
get("setup-form").addEventListener("submit", event => {
  event.preventDefault();
  const eligible = new Set(eligibleQuestions().map(item => item.id));
  const required = requiredIds.filter(id => eligible.has(id));
  const remaining = shuffle([...eligible].filter(id => !bank[id].requiredItem));
  const ids = [...required, ...remaining];
  const count = Number(lengthFilter.value) || ids.length;
  if (ids.length) startSession(ids.slice(0, count));
});
get("required-only").addEventListener("click", () => startSession(requiredIds));
get("resume").addEventListener("click", () => {
  if (session.position === session.items.length) renderResults();
  else renderQuestion();
});
get("pause").addEventListener("click", returnToSetup);
get("new-session").addEventListener("click", returnToSetup);
get("retry").addEventListener("click", () => startSession(shuffle(missedItems().map(item => item.id))));
skip.addEventListener("click", () => grade(-1));
next.addEventListener("click", () => {
  if (session.items[session.position]?.answer === undefined) return;
  session.position++;
  saveSession();
  if (session.position === session.items.length) renderResults();
  else renderQuestion();
});
updateSetup();
show(setup);
