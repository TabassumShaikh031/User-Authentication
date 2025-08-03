const mongoose = require("mongoose")

const userSchema = mongoose.Schema({
    email: {
        type: String,
        required: [true, "Email is required"],
        trim: true,
        unique: [true, "Email must be unique"],
        minLength: [5, "Email must have 5 characters"],
        lowerCase: true,
    },
    password: {
        type: String,
        required: [true, "Password  is required"],
        trim: true,

    },
    verified: {
        type: Boolean,
        default: false,
    },
    verficationCode: {
        type: String,
        select: false,
    },
    verficationCodeValidation: {
        type: Number,
        select: false,
    },
    forgotPasswordCode: {
        type: String,
        select: false,
    },
    forgotPasswordCodeValidation: {
        type: Number,
        select: false,
    }
}, { timestamps: true })

module.exports = mongoose.model("User", userSchema)
