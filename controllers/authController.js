const { signupSchema, signinSchema, acceptCodeSchema, changePasswordSchema, acceptFPCodeSchema } = require("../middlewares/validator");
const User = require("../models/UserModel");
const { doHash, doHashValidation, hmacProcess } = require("../utils/hashing");
const jwt = require("jsonwebtoken")
const transport = require('../middlewares/sendMail')

exports.signup = async (req, res) => {
    const { email, password } = req.body;
    try {
        const { error, value } = signupSchema.validate({ email, password });
        if (error) {
            return res.status(401).json({ success: false, message: error.details.map(detail => detail.message).join(', ') })
        }
        const existinguser = await User.findOne({ email });
        if (existinguser) {
            return res.status(401).json({ success: false, message: "User already exists" })
        }
        const hashedPassword = await doHash(password, 12)
        const newUser = new User({
            email,
            password: hashedPassword
        })
        const result = await newUser.save()
        result.password = undefined;
        res.status(201).json({
            success: true,
            message: "Your account has been created successfully", result
        })
    } catch (error) {
        console.log(error)
    }
}

exports.signin = async (req, res) => {
    const { email, password } = req.body
    try {
        const { error, value } = signinSchema.validate({ email, password })
        if (error) {
            return res.status(401).json({ success: false, message: error.details.map(detail => detail.message).join(', ') })
        }
        const existingUser = await User.findOne({ email }).select('+pasword')
        if (!existingUser) {
            return res.status(401).json({ success: false, message: "User does not exists" })
        }
        const result = await doHashValidation(password, existingUser.password)
        if (!result) {
            return res.status(401).json({ success: false, message: "invalid credentials" })
        }
        //sign a token
        const token = jwt.sign({
            userId: existingUser._id,
            email: existingUser.email,
            verified: existingUser.verified,
        }, process.env.TOKEN_SECRET, {
            expiresIn: '8h'
        })
        //cookie should be removed after 8 hour
        res.cookie('Authorization', 'Bearer' + token, {
            expires: new Date(Date.now() + 8 * 3600000), httpOnly: process.env.NODE_ENV === 'production',
            secure: process.env.NODE_ENV === 'production'
        }).json({
            success: true,
            token,
            message: "logged in Sucessfully"
        })

    } catch (error) {
        console.log(error)
    }
}

exports.signout = async (req, res) => {
    res.clearCookie('Authorization').status(200).json({ sucess: true, message: "logged out successfully" })
}

//to make user verified for that send email to user  with a code
exports.sendVerificationCode = async (req, res) => {
    const { email } = req.body;
    try {
        const existingUser = await User.findOne({ email })
        if (!existingUser) {
            return res.status(404).json({ success: false, message: "User does not exists" })
        }
        if (existingUser.verified) {
            return res.status(400)
                .json({ success: false, message: "You are already verified" });
        }
        const codeValue = Math.floor(Math.random() * 1000000).toString()
        //to semd the code to user
        let info = await transport.sendMail({
            from: process.env.NODE_CODE_SENDING_EMAIL_ADDRESS,
            to: existingUser.email,
            subject: "verification code",
            html: `<h1>${codeValue}</h1>`
        })
        if (info.accepted[0] === existingUser.email) {
            const hashCodedValue = hmacProcess(codeValue, process.env.HMAC_VERIFICATION_CODE_SECRET)
            existingUser.verficationCode = hashCodedValue;
            existingUser.verficationCodeValidation = Date.now()
            await existingUser.save()
            res.status(200).json({ success: true, message: 'Code sent!' })
        }
        res.status(400).json({ success: false, message: 'Code sent failed' })
    } catch (error) {
        console.log(error)
    }
}

exports.verifyVerificationCode = async (req, res) => {
    const { email, providedCode } = req.body;
    try {
        const { error, value } = acceptCodeSchema.validate({ email, providedCode });
        if (error) {
            return res.status(401).json({ success: false, message: error.details.map(detail => detail.message).join(', ') })
        }
        const codeValue = providedCode.toString();
        const existingUser = await User.findOne({ email }).select("+verficationCode +verficationCodeValidation")
        if (!existingUser) {
            return res.status(401).json({ success: false, message: "User does not exists" })
        }
        if (existingUser.verified) {
            return res.status(400)
                .json({ success: false, message: "You are already verified" });
        }

        if (!existingUser.verficationCode || !existingUser.verficationCodeValidation) {
            return res.status(400)
                .json({ success: false, message: "Something is wrong with the code" });
        }
        // if the code has been send before 5 min 
        if (Date.now() - existingUser.verficationCodeValidation > 5 * 60 * 10000) {
            return res.status(400)
                .json({ success: false, message: "Code has been expired" });
        }
        const hashedCodeValue = hmacProcess(codeValue, process.env.HMAC_VERIFICATION_CODE_SECRET)
        if (hashedCodeValue == existingUser.verficationCode) {
            existingUser.verified = true;
            existingUser.verficationCodeValidation = undefined;
            existingUser.verficationCode = undefined;
            await existingUser.save()
            return res.status(200).json({ success: true, message: "your account has been verified" })

        }

    } catch (error) {
        console.log(error)
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
}

exports.chanegPassword = async (req, res) => {
    const { userId, verified } = req.user;
    const { oldPassword, newPassword } = req.body
    try {
        const { error, value } = changePasswordSchema.validate({ oldPassword, newPassword });
        if (error) {
            return res.status(401).json({ success: false, message: error.details.map(detail => detail.message).join(', ') })
        }
        if (!verified) {
            return res.status(400).json({ success: false, message: "You are not verified user" });
        }
        const existingUser = await User.findOne({ _id: userId }).select('+password')
        if (!existingUser) {
            return res.status(401).json({ success: false, message: "User does not exists" })
        }
        const result = await doHashValidation(oldPassword, existingUser.password)
        if (!result) {
            return res.status(401).json({ success: false, message: "Invalid credentials" })
        }
        const hashedPassword = await doHash(newPassword, 12)
        existingUser.password = hashedPassword
        await existingUser.save()
        res.status(200).json({ success: true, message: "password updated!" })
    } catch (error) {
        console.log(error)
    }

}

exports.sendForgotPasswordCode = async (req, res) => {
    const { email } = req.body;
    try {
        const existingUser = await User.findOne({ email })
        if (!existingUser) {
            return res.status(404).json({ success: false, message: "User does not exists" })
        }

        const codeValue = Math.floor(Math.random() * 1000000).toString()
        //to semd the code to user
        let info = await transport.sendMail({
            from: process.env.NODE_CODE_SENDING_EMAIL_ADDRESS,
            to: existingUser.email,
            subject: "Forgot Password code",
            html: `<h1>${codeValue}</h1>`
        })
        if (info.accepted[0] === existingUser.email) {
            const hashCodedValue = hmacProcess(codeValue, process.env.HMAC_VERIFICATION_CODE_SECRET)
            existingUser.forgotPasswordCode = hashCodedValue;
            existingUser.forgotPasswordCodeValidation = Date.now()
            await existingUser.save()
            res.status(200).json({ success: true, message: 'Code sent!' })
        }
        res.status(400).json({ success: false, message: 'Code sent failed' })
    } catch (error) {
        console.log(error)
    }
}

exports.verifyForgotPassowordCode = async (req, res) => {
    const { email, providedCode, newPassword } = req.body;
    try {
        const { error, value } = acceptFPCodeSchema.validate({ email, providedCode, newPassword });
        if (error) {
            return res.status(401).json({ success: false, message: error.details.map(detail => detail.message).join(', ') })
        }
        const codeValue = providedCode.toString();
        const existingUser = await User.findOne({ email }).select("+forgotPasswordCode +forgotPasswordCodeValidation")
        if (!existingUser) {
            return res.status(401).json({ success: false, message: "User does not exists" })
        }
        if (!existingUser.forgotPasswordCode || !existingUser.forgotPasswordCodeValidation) {
            return res.status(400)
                .json({ success: false, message: "Something is wrong with the code" });
        }
        // if the code has been send before 5 min 
        if (Date.now() - existingUser.forgotPasswordCodeValidation > 5 * 60 * 10000) {
            return res.status(400)
                .json({ success: false, message: "Code has been expired" });
        }
        const hashedCodeValue = hmacProcess(codeValue, process.env.HMAC_VERIFICATION_CODE_SECRET)
        const hashedPassword = await doHash(newPassword, 12)
        if (hashedCodeValue == existingUser.forgotPasswordCode) {
            existingUser.forgotPasswordCodeValidation = undefined;
            existingUser.forgotPassword = undefined;
            existingUser.password = hashedPassword;
            await existingUser.save()
            return res.status(200).json({ success: true, message: "your new Passowrd has been set" })

        }

    } catch (error) {
        console.log(error)
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
}
