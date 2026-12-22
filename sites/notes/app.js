const notes = JSON.parse(localStorage.getItem('notes') || '[]');
const input = document.querySelector('input');
function display() {
  document.querySelector('ul').replaceChildren(
    ...notes.map((note) => {
      const item = document.createElement('li');
      item.textContent = note;
      return item;
    }),
  );
}
document.querySelector('form').onsubmit = (event) => {
  event.preventDefault();
  notes.push(input.value);
  localStorage.setItem('notes', JSON.stringify(notes));
  input.value = '';
  display();
};
display();
