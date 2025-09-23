const express = require('express');
const app = express();
const path = require('path');
const PORT = 3007;

// Set the view engine to EJS
app.set('view engine', 'ejs');

// Serve static files (CSS, client-side JS) from the "public" directory
app.use(express.static(path.join(__dirname, 'public')));

// A simple route to render our game
app.get('/', (req, res) => {
    res.render('index', { title: 'LinkedIn Zombie Shooter' });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});