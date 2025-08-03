const express = require("express")

const router = express.Router()
const postController = require('../controllers/postController')
const { identifier } = require("../middlewares/identification")
router.get('/all-posts',postController.getPosts)
router.get('/single-post',identifier,postController.singlePost)
router.post('/create-post',identifier,postController.createPost)

module.exports = router