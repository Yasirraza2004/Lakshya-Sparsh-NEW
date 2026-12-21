// Optional one-time data cleanup. Back up MongoDB before running this script.
// Removes only obsolete risk profile / suitability assessment fields;
// never deletes users, investor records, or investment targets.
import 'dotenv/config';
import mongoose from 'mongoose';

if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be set');
try {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const users = await db.collection('users').updateMany({}, { $unset: { riskProfile: '' } });
  const targets = await db.collection('investmenttargets').updateMany({}, { $unset: { riskProfile: '', assessments: '' } });
  const investors = await db.collection('investorrecords').updateMany({}, { $unset: { risk: '' } });
  console.log({ usersUpdated: users.modifiedCount, targetsUpdated: targets.modifiedCount, investorRecordsUpdated: investors.modifiedCount });
} finally {
  await mongoose.disconnect();
}
