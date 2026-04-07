const express = require('express');
const app = express();
const session = require('express-session')
const mysql = require('mysql2')

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "joyeux@2010",
    database: "wonderfullapp"
})
db.connect((error)=>{
    if(error) throw error
    console.log("Mysql connected successfully!")
})

app.set("view engine", "ejs")
app.use(express.static('public'))
app.use(express.urlencoded({ extended:true }))
app.use(session({
    secret: "kkahshldshssfg",
    resave: false,
    saveUninitialized: false

}))


//This is to render the actual/landing page when I open my application
//It can later be changed(actually gonna change this to land to the sign in page)

app.get("/", (req, res) => {
    res.render('homepage')
});


//This is grayed out on purpose.
// app.get("/",(req, res)=>{
//     res.render("signup")
// })

app.get('/login', (req, res)=>{
    res.render("login", {error: null})
})

app.get('/signup', (req, res)=>{
    res.render('signup', {error: null})
})
app.post('/signup', (req, res)=>{
    const {username, email, fName, lName, Epass, Cpass, gender} = req.body
    if(!username || !email || !fName || !lName || !Epass || !Cpass || !gender)
        return res.render('signup', { error: "Please fill out all fields!" })

    if(Epass !== Cpass)
        return res.render('signup', { error: "Passwords do not match!" })

    const sql = "insert into users(username, fName,lName, email, password, gender) values(?,?,?,?,?,?);"
    db.query(sql, [username, fName, lName, email, Epass, gender],(err, result)=>{
        if(err) throw err
        res.redirect('/login')
    })
})

app.post('/login', (req, res)=>{
    const {username, password} = req.body
    const sql = "select * from users where username = ? and password = ?;"
    db.query(sql, [username, password], (err, result)=>{
        if(err) throw err

        if(result.length===0)
            return res.render('login', { error: "Invalid username or password!" }) // re-render with error

        req.session.user = username
        res.redirect('/dashboard')
    })
})

const isLoggedIn = (req, res, next)=>{
    if (!req.session.user)
        return res.redirect('/login')
    next()
}

app.get('/dashboard', isLoggedIn, (req, res)=>{
    res.render('dashboard')
})

app.listen(3000, ()=>{
    console.log("server is running on port 3000")
})