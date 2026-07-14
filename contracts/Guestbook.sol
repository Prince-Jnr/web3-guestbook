// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Guestbook
/// @notice On-chain guestbook with persistent messages, likes, and paginated reads.
contract Guestbook {
    struct Message {
        uint256 id;
        address author;
        string content;
        uint256 timestamp;
        uint256 likeCount;
    }

    Message[] private messages;

    // messageId => liker address => has liked
    mapping(uint256 => mapping(address => bool)) private hasLiked;

    uint256 public constant MAX_CONTENT_LENGTH = 280;

    event MessagePosted(uint256 indexed id, address indexed author, string content, uint256 timestamp);
    event MessageLiked(uint256 indexed id, address indexed liker, uint256 newLikeCount);
    event MessageUnliked(uint256 indexed id, address indexed liker, uint256 newLikeCount);

    error EmptyMessage();
    error MessageTooLong();
    error InvalidMessageId();
    error AlreadyLiked();
    error NotLiked();

    /// @notice Post a new message to the guestbook.
    function postMessage(string calldata content) external {
        uint256 len = bytes(content).length;
        if (len == 0) revert EmptyMessage();
        if (len > MAX_CONTENT_LENGTH) revert MessageTooLong();

        uint256 id = messages.length;
        messages.push(
            Message({
                id: id,
                author: msg.sender,
                content: content,
                timestamp: block.timestamp,
                likeCount: 0
            })
        );

        emit MessagePosted(id, msg.sender, content, block.timestamp);
    }

    /// @notice Like a message. Reverts if the message doesn't exist or was already liked by caller.
    function likeMessage(uint256 id) external {
        if (id >= messages.length) revert InvalidMessageId();
        if (hasLiked[id][msg.sender]) revert AlreadyLiked();

        hasLiked[id][msg.sender] = true;
        messages[id].likeCount += 1;

        emit MessageLiked(id, msg.sender, messages[id].likeCount);
    }

    /// @notice Remove a like from a message.
    function unlikeMessage(uint256 id) external {
        if (id >= messages.length) revert InvalidMessageId();
        if (!hasLiked[id][msg.sender]) revert NotLiked();

        hasLiked[id][msg.sender] = false;
        messages[id].likeCount -= 1;

        emit MessageUnliked(id, msg.sender, messages[id].likeCount);
    }

    /// @notice Total number of messages ever posted.
    function totalMessages() external view returns (uint256) {
        return messages.length;
    }

    /// @notice Whether `liker` has liked message `id`.
    function didLike(uint256 id, address liker) external view returns (bool) {
        return hasLiked[id][liker];
    }

    /// @notice Fetch a single message by id.
    function getMessage(uint256 id) external view returns (Message memory) {
        if (id >= messages.length) revert InvalidMessageId();
        return messages[id];
    }

    /// @notice Paginated read of messages, newest first.
    /// @param offset Number of messages to skip from the most recent end.
    /// @param limit Max number of messages to return.
    function getMessages(uint256 offset, uint256 limit) external view returns (Message[] memory) {
        uint256 total = messages.length;
        if (offset >= total) {
            return new Message[](0);
        }

        uint256 available = total - offset;
        uint256 count = available < limit ? available : limit;
        Message[] memory page = new Message[](count);

        // newest first: start from (total - 1 - offset) and walk backwards
        for (uint256 i = 0; i < count; i++) {
            page[i] = messages[total - 1 - offset - i];
        }

        return page;
    }
}
