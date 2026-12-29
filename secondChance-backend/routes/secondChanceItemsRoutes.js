const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const connectToDatabase = require('../models/db');
const logger = require('../logger');

// Define the upload directory path
const directoryPath = 'public/images';

// Set up storage for uploaded files
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, directoryPath); // Specify the upload directory
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname); // Use the original file name
  },
});

const upload = multer({ storage: storage });


// Get all secondChanceItems
router.get('/', async (req, res, next) => {
    logger.info('/ called');
    try {
        //Step 2: task 1 - Retrieve the database connection
        const db = await connectToDatabase();

        //Step 2: task 2 - Retrieve the collection
        const collection = db.collection("secondChanceItems");

        //Step 2: task 3 - Fetch all secondChanceItems
        const secondChanceItems = await collection.find({}).toArray();

        //Step 2: task 4 - Return secondChanceItems
        res.json(secondChanceItems);

    } catch (e) {
        logger.error('oops something went wrong', e);
        next(e);
    }
});


// Add a new item
router.post('/', upload.single('file'), async(req, res, next) => {
    try {
        // Step 3: Task 1 - Connect to MongoDB
        const db = await connectToDatabase();

        // Step 3: Task 2 - Retrieve the collection
        const collection = db.collection("secondChanceItems");

        // Step 3: Task 3 - Create a new item from request body
        const secondChanceItem = req.body;

        // Step 3: Task 4 - Get the last ID and increment by 1
        const items = await collection.find({}).toArray();

        const lastId = items.reduce(
            (max, item) => Math.max(max, Number(item.id) || 0),
            0
        );

        secondChanceItem.id = String(lastId + 1);

        // Step 3: Task 5 - Set the current date
        secondChanceItem.date_added = Math.floor(Date.now() / 1000);

        // Step 3: Task 7 - Set the uploaded image path
        if (req.file) {
            secondChanceItem.image = `/images/${req.file.filename}`;
        }

        // Step 3: Task 6 - Add the item to the database
        const result = await collection.insertOne(secondChanceItem);

        res.status(201).json({
            ...secondChanceItem,
            _id: result.insertedId
        });

    } catch (e) {
        next(e);
    }
});


// Get a single secondChanceItem by ID
router.get('/:id', async (req, res, next) => {
    try {
        // Step 4: Task 1 - Connect to MongoDB
        const db = await connectToDatabase();

        // Step 4: Task 2 - Retrieve the collection
        const collection = db.collection("secondChanceItems");

        // Step 4: Task 3 - Find a specific secondChanceItem by ID
        const id = req.params.id;
        const secondChanceItem = await collection.findOne({ id: id });

        // Step 4: Task 4 - Return the secondChanceItem
        if (!secondChanceItem) {
            return res.status(404).send("secondChanceItem not found");
        }

        res.json(secondChanceItem);

    } catch (e) {
        next(e);
    }
});


// Update an existing item
router.put('/:id', async(req, res, next) => {
    try {
        // Step 5: Task 1 - Connect to MongoDB
        const db = await connectToDatabase();

        // Step 5: Task 2 - Retrieve the collection
        const collection = db.collection("secondChanceItems");

        // Step 5: Task 3 - Check if the item exists
        const id = req.params.id;
        const secondChanceItem = await collection.findOne({ id: id });

        if (!secondChanceItem) {
            return res.status(404).send("secondChanceItem not found");
        }

        // Step 5: Task 4 - Update the item's attributes
        await collection.updateOne(
            { id: id },
            {
                $set: {
                    category: req.body.category,
                    condition: req.body.condition,
                    age_days: Number(req.body.age_days),
                    description: req.body.description,
                    age_years: Number(
                        (Number(req.body.age_days) / 365).toFixed(1)
                    ),
                    updatedAt: new Date()
                }
            }
        );

        // Step 5: Task 5 - Send confirmation
        res.status(200).json({
            message: "secondChanceItem updated successfully"
        });

    } catch (e) {
        next(e);
    }
});


// Delete an existing item
router.delete('/:id', async(req, res, next) => {
    try {
        // Step 6: Task 1 - Connect to MongoDB
        const db = await connectToDatabase();

        // Step 6: Task 2 - Retrieve the collection
        const collection = db.collection("secondChanceItems");

        // Step 6: Task 3 - Check if the item exists
        const id = req.params.id;
        const secondChanceItem = await collection.findOne({ id: id });

        if (!secondChanceItem) {
            return res.status(404).send("secondChanceItem not found");
        }

        // Step 6: Task 4 - Delete the item
        await collection.deleteOne({ id: id });

        res.status(200).json({
            message: "secondChanceItem deleted successfully"
        });

    } catch (e) {
        next(e);
    }
});


module.exports = router;
