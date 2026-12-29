
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const connectToDatabase = require('../models/db');
const logger = require('../logger');
const { body, validationResult } = require('express-validator');

router.post('/register', async (req, res) => {
    try {
        // Task 1: Connect to secondChance in MongoDB
        const db = await connectToDatabase();

        // Task 2: Access MongoDB users collection
        const collection = db.collection("users");

        const { email, password, firstName, lastName } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Task 3: Check if user already exists
        const existingUser = await collection.findOne({ email });

        if (existingUser) {
            return res.status(400).json({
                message: "User already exists"
            });
        }

        // Task 4: Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Task 5: Insert the user into the database
        const user = {
            email,
            firstName,
            lastName,
            password: hashedPassword
        };

        const result = await collection.insertOne(user);
        user._id = result.insertedId;

        // Task 6: Create JWT authentication
        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        // Task 7: Log successful registration
        logger.info(`User registered successfully: ${email}`);

        // Task 8: Return email and token as JSON
        return res.status(201).json({
            email: user.email,
            token: token
        });

    } catch (e) {
        logger.error(e);
        return res.status(500).send('Internal server error');
    }
});

router.post('/login', async (req, res) => {
    try {
        // Task 1: Connect to secondChance in MongoDB
        const db = await connectToDatabase();

        // Task 2: Access MongoDB users collection
        const collection = db.collection("users");

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Task 3: Check user credentials in the database
        const user = await collection.findOne({ email });

        if (user) {

            // Task 4: Compare password with stored hashed password
            const passwordMatch = await bcrypt.compare(
                password,
                user.password
            );

            if (!passwordMatch) {
                return res.status(401).json({
                    message: "Invalid credentials"
                });
            }

            // Task 5: Fetch user details
            const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
            const userEmail = user.email;

            // Task 6: Create JWT authentication
            const authtoken = jwt.sign(
                { id: user._id },
                process.env.JWT_SECRET,
                { expiresIn: '1h' }
            );

            logger.info(`User logged in successfully: ${userEmail}`);

            return res.json({
                authtoken,
                userName,
                userEmail
            });
        }

        // Task 7: Send message if user is not found
        return res.status(404).json({
            message: "User not found"
        });

    } catch (e) {
        logger.error(e);
        return res.status(500).send('Internal server error');
    }
});

router.put('/update', [
    body('firstName').optional().isString().trim().notEmpty(),
    body('lastName').optional().isString().trim().notEmpty(),
    body('email').optional().isEmail()
], async (req, res) => {

    // Task 2: Validate the input
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            errors: errors.array()
        });
    }

    try {
        // Task 3: Check if email is present in the header
        const email = req.headers.email;

        if (!email) {
            return res.status(400).json({
                message: "Email is required in the header"
            });
        }

        // Verify authentication token
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith('Bearer ')) {
            return res.status(401).json({
                message: "Authentication token is required"
            });
        }

        let decoded;

        try {
            decoded = jwt.verify(
                authorization.split(' ')[1],
                process.env.JWT_SECRET
            );
        } catch (error) {
            return res.status(401).json({
                message: "Invalid or expired token"
            });
        }

        // Task 4: Connect to MongoDB
        const db = await connectToDatabase();
        const collection = db.collection("users");

        // Task 5: Find the user credentials
        const existingUser = await collection.findOne({ email });

        if (!existingUser) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (String(existingUser._id) !== String(decoded.id)) {
            return res.status(403).json({
                message: "Unauthorized profile update"
            });
        }

        const { firstName, lastName } = req.body;

        if (firstName !== undefined) {
            existingUser.firstName = firstName;
        }

        if (lastName !== undefined) {
            existingUser.lastName = lastName;
        }

        if (req.body.email && req.body.email !== email) {
            const duplicateUser = await collection.findOne({
                email: req.body.email
            });

            if (duplicateUser) {
                return res.status(400).json({
                    message: "Email already exists"
                });
            }

            existingUser.email = req.body.email;
        }

        existingUser.updatedAt = new Date();

        // Task 6: Update the user credentials
        await collection.updateOne(
            { _id: existingUser._id },
            {
                $set: {
                    firstName: existingUser.firstName,
                    lastName: existingUser.lastName,
                    email: existingUser.email,
                    updatedAt: existingUser.updatedAt
                }
            }
        );

        // Task 7: Create JWT authentication
        const authtoken = jwt.sign(
            { id: existingUser._id },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        logger.info(`User profile updated: ${existingUser.email}`);

        res.json({ authtoken });

    } catch (e) {
        logger.error(e);
        return res.status(500).send('Internal server error');
    }
});

module.exports = router;
