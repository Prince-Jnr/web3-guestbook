const { expect } = require("chai");
const { ethers } = require("hardhat");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("Guestbook", function () {
  let guestbook, owner, alice, bob;

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    const Guestbook = await ethers.getContractFactory("Guestbook");
    guestbook = await Guestbook.deploy();
    await guestbook.waitForDeployment();
  });

  describe("Posting messages", function () {
    it("stores a message and emits MessagePosted", async function () {
      await expect(guestbook.connect(alice).postMessage("hello world"))
        .to.emit(guestbook, "MessagePosted")
        .withArgs(0, alice.address, "hello world", anyValue);

      const msg = await guestbook.getMessage(0);
      expect(msg.content).to.equal("hello world");
      expect(msg.author).to.equal(alice.address);
    });

    it("rejects empty messages", async function () {
      await expect(guestbook.postMessage("")).to.be.revertedWithCustomError(
        guestbook,
        "EmptyMessage"
      );
    });

    it("rejects messages over 280 chars", async function () {
      const longMsg = "a".repeat(281);
      await expect(guestbook.postMessage(longMsg)).to.be.revertedWithCustomError(
        guestbook,
        "MessageTooLong"
      );
    });

    it("increments total message count", async function () {
      await guestbook.postMessage("one");
      await guestbook.postMessage("two");
      expect(await guestbook.totalMessages()).to.equal(2);
    });
  });

  describe("Likes", function () {
    beforeEach(async function () {
      await guestbook.connect(alice).postMessage("likeable message");
    });

    it("allows liking a message", async function () {
      await expect(guestbook.connect(bob).likeMessage(0))
        .to.emit(guestbook, "MessageLiked")
        .withArgs(0, bob.address, 1);

      const msg = await guestbook.getMessage(0);
      expect(msg.likeCount).to.equal(1);
    });

    it("prevents double-liking", async function () {
      await guestbook.connect(bob).likeMessage(0);
      await expect(guestbook.connect(bob).likeMessage(0)).to.be.revertedWithCustomError(
        guestbook,
        "AlreadyLiked"
      );
    });

    it("allows unliking", async function () {
      await guestbook.connect(bob).likeMessage(0);
      await guestbook.connect(bob).unlikeMessage(0);
      const msg = await guestbook.getMessage(0);
      expect(msg.likeCount).to.equal(0);
    });

    it("prevents unliking without having liked", async function () {
      await expect(guestbook.connect(bob).unlikeMessage(0)).to.be.revertedWithCustomError(
        guestbook,
        "NotLiked"
      );
    });

    it("reverts liking a nonexistent message", async function () {
      await expect(guestbook.connect(bob).likeMessage(99)).to.be.revertedWithCustomError(
        guestbook,
        "InvalidMessageId"
      );
    });
  });

  describe("Pagination", function () {
    beforeEach(async function () {
      for (let i = 0; i < 5; i++) {
        await guestbook.postMessage(`message ${i}`);
      }
    });

    it("returns newest-first pages", async function () {
      const page = await guestbook.getMessages(0, 2);
      expect(page.length).to.equal(2);
      expect(page[0].content).to.equal("message 4");
      expect(page[1].content).to.equal("message 3");
    });

    it("handles offset correctly", async function () {
      const page = await guestbook.getMessages(3, 2);
      expect(page.length).to.equal(2);
      expect(page[0].content).to.equal("message 1");
      expect(page[1].content).to.equal("message 0");
    });

    it("returns empty array when offset exceeds total", async function () {
      const page = await guestbook.getMessages(10, 2);
      expect(page.length).to.equal(0);
    });

    it("clamps limit to available messages", async function () {
      const page = await guestbook.getMessages(4, 10);
      expect(page.length).to.equal(1);
    });
  });
});