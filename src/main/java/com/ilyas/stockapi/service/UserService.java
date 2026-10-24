package com.ilyas.stockapi.service;

import com.ilyas.stockapi.dto.ChangePasswordRequest;
import com.ilyas.stockapi.dto.UserRequest;
import com.ilyas.stockapi.dto.UserResponse;
import com.ilyas.stockapi.entity.AppUser;
import com.ilyas.stockapi.exception.BadRequestException;
import com.ilyas.stockapi.exception.ConflictException;
import com.ilyas.stockapi.exception.NotFoundException;
import com.ilyas.stockapi.repository.AppUserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class UserService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(AppUserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public Page<UserResponse> find(Pageable pageable) {
        return userRepository.findAll(pageable).map(UserResponse::from);
    }

    @Transactional
    public UserResponse create(UserRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw new ConflictException("Username " + request.username() + " is already taken");
        }
        AppUser user = new AppUser();
        user.setUsername(request.username());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        return UserResponse.from(userRepository.save(user));
    }

    // The logged-in user changes their own password, proving they know the current one
    @Transactional
    public void changeOwnPassword(String username, ChangePasswordRequest request) {
        AppUser user = userRepository.findByUsername(username).orElseThrow(NotFoundException::new);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("The current password is incorrect");
        }
        if (request.newPassword().equals(request.currentPassword())) {
            throw new BadRequestException("The new password must be different from the current one");
        }
        setPassword(user, request.newPassword());
    }

    // An admin sets a new password for someone else, e.g. a cashier who forgot theirs.
    // Their own goes through changeOwnPassword, which asks for the current one.
    @Transactional
    public void resetPassword(Long id, String newPassword, String currentUsername) {
        AppUser user = userRepository.findById(id).orElseThrow(NotFoundException::new);
        if (user.getUsername().equals(currentUsername)) {
            throw new ConflictException("Use 'change my password' for your own account");
        }
        setPassword(user, newPassword);
    }

    // A new version makes every token issued with the old password stop working (AccountJwtConverter)
    private void setPassword(AppUser user, String newPassword) {
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setTokenVersion(user.getTokenVersion() + 1);
    }

    @Transactional
    public void delete(Long id, String currentUsername) {
        AppUser user = userRepository.findById(id).orElseThrow(NotFoundException::new);
        if (user.getUsername().equals(currentUsername)) {
            throw new ConflictException("You cannot delete your own account");
        }
        userRepository.delete(user);
    }
}
