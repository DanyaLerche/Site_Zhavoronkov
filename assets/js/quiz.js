const questions = [
  {
    text: 'А когда с человеком может произойти дрожемент?',
    answers: [
      { text: 'Когда он влюбляется' },
      { text: 'Когда он идёт шопиться' },
      { text: 'Когда он слышит смешную шутку' },
      { text: 'Когда он боится, пугается', correct: true }
    ],
    explanation: 'Дрожемент — состояние крайнего напряжения и страха.'
  },
  {
    text: 'Говорят, Антон заовнил всех. Это ещё как понимать?',
    answers: [
      { text: 'Как так, заовнил? Ну и хамло. Кто с ним теперь дружить-то будет?' },
      { text: 'Антон очень надоедливый и въедливый человек, всех задолбал' },
      { text: 'Молодец, Антон, всех победил!', correct: true },
      { text: 'Нет ничего плохого в том, что Антон тщательно выбирает себе друзей' }
    ],
    explanation: 'Заовнить происходит от английского own и означает победить, завладеть.'
  },
  {
    text: 'А фразу «заскамить мамонта» как понимать?',
    answers: [
      { text: 'Разозлить кого-то из родителей' },
      { text: 'Увлекаться археологией' },
      { text: 'Развести недотёпу на деньги', correct: true },
      { text: 'Оскорбить пожилого человека' }
    ],
    explanation: 'Заскамить мамонта — обмануть или развести на деньги доверчивого человека.'
  },
  {
    text: 'Кто такие бефефе?',
    answers: [
      { text: 'Вши?' },
      { text: 'Милые котики, такие милые, что бефефе' },
      { text: 'Лучшие друзья', correct: true },
      { text: 'Люди, которые не держат слово' }
    ],
    explanation: 'Бефефе — лучшие друзья, от английского best friends forever.'
  },
  {
    text: 'Что можно назвать крашем, если ты чиллишь в компании и вдруг залипаешь на кого-то?',
    answers: [
      { text: 'Человек, который тебе очень нравится и вызывает симпатию', correct: true },
      { text: 'Тот, на кого приятно смотреть и хочется общаться', correct: true },
      { text: 'Твоя сильно накрашенная подруга, которая переоценила свой макияж' },
      { text: 'Трэш в более мягкой интерпретации' }
    ],
    explanation: 'Краш — объект симпатии; чиллить — отдыхать; залипать — засматриваться. В этом вопросе нужно выбрать оба правильных варианта.'
  }
];
function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const quiz = document.querySelector('#quiz');
const result = document.querySelector('#result');
const restart = document.querySelector('#restart');
let order, current, score, history;

function start() {
  order = shuffle(questions);
  current = 0;
  score = 0;
  history = [];
  result.textContent = '';
  restart.hidden = true;
  showQuestion();
}

function showQuestion() {
  quiz.replaceChildren();
  const question = order[current];
  const title = document.createElement('h2');
  title.className = 'question';
  title.tabIndex = -1;
  title.textContent = `${current + 1}. ${question.text}`;
  const answers = document.createElement('div');
  answers.className = 'answers';
  const required = question.answers.filter(answer => answer.correct).length;
  const hint = document.createElement('p');
  hint.textContent = required === 1 ? 'Выберите 1 ответ.' : `Выберите ${required} ответа.`;
  const submit = document.createElement('button');
  submit.textContent = 'Ответить';
  submit.className = 'submit';
  submit.disabled = true;
  quiz.append(title, hint, answers, submit);
  if (current > 0) title.focus();
  let locked = false;
  let selected = [];
  const options = shuffle(question.answers);
  options.forEach(answer => {
    const button = document.createElement('button');
    button.className = 'answer';
    button.textContent = answer.text;
    button.setAttribute('aria-pressed', 'false');
    answers.append(button);

    button.onclick = () => {
      if (locked) return;
      if (selected.includes(answer)) {
        selected = selected.filter(item => item !== answer);
      } else if (required === 1) {
        selected = [answer];
      } else if (selected.length < required) {
        selected.push(answer);
      }
      [...answers.children].forEach((item, index) => {
        const active = selected.includes(options[index]);
        item.classList.toggle('selected', active);
        item.setAttribute('aria-pressed', String(active));
      });
      submit.disabled = selected.length !== required;
    };
  });
  submit.onclick = () => {
    if (locked || selected.length !== required) return;
    locked = true;
    submit.disabled = true;
    const correct = selected.every(answer => answer.correct);
    if (correct) score++;
    history.push({ question, correct });
    const buttons = [...answers.children];
    const chosen = buttons.filter(item => item.classList.contains('selected'));
    buttons.forEach(item => { item.disabled = true; });
    chosen.forEach(item => item.classList.add(correct ? 'correct' : 'wrong'));
    if (correct) {
      chosen.forEach(item => {
        const explanation = document.createElement('span');
        explanation.className = 'explanation';
        explanation.textContent = question.explanation;
        item.append(explanation);
      });
    }
    setTimeout(() => {
      title.textContent += correct ? ' ✅' : ' ❌';
      const moving = correct ? [...buttons.filter(item => !chosen.includes(item)), ...chosen] : buttons;
      moving.forEach((item, index) => {
        setTimeout(() => item.classList.add('leave'), index * 150);
      });
      setTimeout(() => {
        current++;
        if (current < order.length) showQuestion();
        else finish();
      }, moving.length * 150 + 500);
    }, 2000);
  };
}

function finish() {
  result.textContent = `Вопросы закончились. Правильных ответов: ${score} из ${order.length}. Нажмите на вопрос, чтобы посмотреть ответ.`;
  quiz.replaceChildren();
  const explanation = document.createElement('p');
  history.forEach((item, index) => {
    const button = document.createElement('button');
    button.className = 'question';
    button.textContent = `${index + 1}. ${item.question.text} ${item.correct ? '✅' : '❌'}`;
    button.onclick = () => {
      explanation.textContent = item.question.answers.filter(answer => answer.correct).map(answer => answer.text).join(' / ') + '. ' + item.question.explanation;
      button.after(explanation);
    };
    quiz.append(button);
  });
  restart.hidden = false;
  result.tabIndex = -1;
  result.focus();
}

restart.onclick = () => {
  start();
  quiz.querySelector('.question').focus();
};
start();
