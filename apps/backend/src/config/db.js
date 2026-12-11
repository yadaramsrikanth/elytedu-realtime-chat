const mongoose = require("mongoose")
const dns = require("dns")
dns.setServers(["8.8.8.8", "1.1.1.1"])
const connectDB = async () => {

    try {
        await mongoose.connect(process.env.MONGO_URL)
        console.log("MongoDB Connected successfully")
    } catch (error) {
        console.error("MongoDb Connection failed", error.message)
        process.exit(1)
    }
}

module.exports = connectDB