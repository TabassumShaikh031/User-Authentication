const { createPostSchema } = require("../middlewares/validator");
const post = require("../models/postModels");

exports.getPosts = async (req, res) => {
    const { page } = req.query
    const postsPerPage = 10

    try {
        let pageNum = 0;
        if (page <= 1) {
            pageNum = 0
        } else {
            pageNum = page - 1
        }
        const result = await post.find().sort({ createdAt: -1 }).skip(pageNum * postsPerPage).limit(postsPerPage).populate({
            path: 'userId',
            select: 'email',
        })
        res.status(200).json({ success: true, message: 'posts', data: result })
    } catch (error) {
        console.log(error)
    }
}

exports.createPost = async (req, res) => {
    const { title, description } = req.body
    const { userId } = req.user
    try {
        const { error, value } = createPostSchema.validate({ title, description, userId });
        if (error) {
            return res.status(401).json({ success: false, message: error.details.map(detail => detail.message).join(', ') })
        }
        const result = await post.create({
            title,
            description,
            userId,
        })
        res.status(201).json({ success: true, message: 'created successfully', data: result })
    } catch (error) {
        console.log(error)
    }
}

exports.singlePost = async (req, res) => {
    const { _id } = req.query
    const postsPerPage = 10
    try {
        
        const result = await post.findOne({_id})
        res.status(200).json({ success: true, message: 'single post', data: result })
    } catch (error) {
        console.log(error)
    }
}