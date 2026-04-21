require('dotenv').config()
const express = require('express');
const app = express();
const session = require('express-session')
const mysql = require('mysql2/promise')
const helmet = require('helmet')
const bcrypt = require('bcrypt')
const rateLimit = require('express-rate-limit')
const PORT = process.env.PORT

//safety check: ensure SESSION_SECRET is set before starting
if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET is not set in .env!")

//connecting to the database
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
})
async function connectDatabase(){
    try{
        const conn = await db.getConnection()
        console.log("Mysql connected successfully!")
        conn.release()
    }catch(err){
        console.error("SQL connection error ",err.message)
        process.exit(1)
    }

}
connectDatabase()

//
app.set("view engine", "ejs")
app.use(express.static('public'))
app.use(express.urlencoded({ extended:true }))
app.use(helmet())
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie:{
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 1000 * 60 * 60 * 2
    }

}))

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const isStrongPassword = (pass) => pass.length >= 8 

//rate limiter applied to login and signup to prevent brute force
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 })
app.use('/login', limiter)
app.use('/signup', limiter)

const isLoggedIn = (req, res, next)=>{
    if (!req.session.user)
        return res.redirect('/login')
    next()
}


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
    if (req.session.user) return res.redirect('/dashboard')
    res.render("login", {error: null})
})

app.get('/signup', (req, res)=>{
    if (req.session.user) return res.redirect('/dashboard')
    res.render('signup', {error: null})
})

//validation at sign up
app.post('/signup', async (req, res)=>{
    const {username, email, fName, lName, Epass, Cpass, gender} = req.body
    if(!username || !email || !fName || !lName || !Epass || !Cpass || !gender)
        return res.render('signup', { error: "Please fill out all fields!" })

    if(!isValidEmail(email))
        return res.render('signup', {error: "Email is not valid!"})
    if(!isStrongPassword(Epass))
        return res.render('signup', {error: "Password must be at least 8 characters!"})

    if(Epass !== Cpass)
        return res.render('signup', { error: "Passwords do not match!" })
    if(username.length>30 || fName.length > 40 || lName.length > 50)
        return res.render('signup', {error: "Username too long!"})

    try{
        const [existing] = await db.query("select id from users where username = ? or email = ?;", [username, email])
        if (existing.length > 0)
            return res.render('signup', {error: "Username or email already taken!"})

        const hashedPassword = await bcrypt.hash(Epass, 12)

        const sql = "insert into users(username, fName,lName, email, password, gender) values(?,?,?,?,?,?);"
        await db.query(sql, [username, fName, lName, email, hashedPassword, gender])
        res.redirect('/login')

}catch(err){
    console.error("SQL connection error ",err.message)
    res.render('signup',{error: "Something went wrong, please try again later!"})
}
})


//validation at login 
app.post('/login', async (req, res)=>{
    const {username, email, password} = req.body
    if(!username || !email || !password)
        return res.render('login', {error:"Please enter credentials to validate!"})

    try{
        const [rows] = await db.query("select * from users where username = ?;", [username])
        if (rows.length ===0)
            return res.render('login', {error: "Invalid username or password!"})
        const user = rows[0]
        const passwordMatch = await bcrypt.compare(password, user.password)
        if(!passwordMatch)
            return res.render('login', {error: "Invalid username or password!"})


        req.session.user = {
            id: user.id,
            username: user.username,
            fName: user.fName,
            email: user.email
        }
 
        res.redirect('/dashboard')
 
    }catch(err){
        console.error("SQL connection error", err.message)
        res.render('login', {error: "Something went wrong, please try again later!"})
    }

})



app.get('/dashboard', isLoggedIn, (req, res)=>{
    res.render('dashboard', {error: req.session.user})
})

app.get('/logout', (req, res)=>{
    req.session.destroy(err=>{
        if(err) 
            console.error("Logout error", err.message)
        res.redirect('/login')
    })
})


 
//404 Handler 
app.use((req, res) => {
    res.status(404).render('404')
})
 
//Global Error Handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err.stack)
    res.status(500).send('Internal Server Error')
})
 
//Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})