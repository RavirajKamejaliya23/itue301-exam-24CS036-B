require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Doctor = require('../models/Doctor');

const DOCTORS = [
  {
    name: 'Dr. Meera Shah',
    specialization: 'General Physician',
    consultationFee: 500,
    isAvailable: true
  },
  {
    name: 'Dr. Aarav Patel',
    specialization: 'Cardiologist',
    consultationFee: 800,
    isAvailable: true
  },
  {
    name: 'Dr. Kavya Desai',
    specialization: 'Dermatologist',
    consultationFee: 600,
    isAvailable: false
  }
];

const DEMO_USERS = [
  {
    name: 'Dr. Meera Shah',
    email: 'doctor@medislot.demo',
    password: 'Password123!',
    phone: '9876543210',
    role: 'doctor'
  },
  {
    name: 'Raviraj Patient',
    email: 'patient1@medislot.demo',
    password: 'Password123!',
    phone: '9876543211',
    role: 'patient'
  },
  {
    name: 'Asha Patient',
    email: 'patient2@medislot.demo',
    password: 'Password123!',
    phone: '9876543212',
    role: 'patient'
  }
];

const seedDatabase = async () => {
  try {
    await connectDB();

    // Upsert doctors without duplicating or deleting appointments
    for (const doc of DOCTORS) {
      await Doctor.updateOne(
        { name: doc.name, specialization: doc.specialization },
        { $setOnInsert: doc },
        { upsert: true }
      );
    }

    // Upsert demo users (doctor + 2 patients) without duplicating
    for (const u of DEMO_USERS) {
      const existing = await User.findOne({ email: u.email });
      if (!existing) {
        const hashedPassword = await bcrypt.hash(u.password, 10);
        await User.create({
          name: u.name,
          email: u.email,
          password: hashedPassword,
          phone: u.phone,
          role: u.role
        });
      }
    }

    const doctorCount = await Doctor.countDocuments();
    const userCount = await User.countDocuments();
    console.log(`Seed complete. Doctors: ${doctorCount}, Users: ${userCount}`);
    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
};

seedDatabase();
