package com.ilyas.stockapi.service;

import com.ilyas.stockapi.demo.DemoDataLoader;
import com.ilyas.stockapi.dto.ChangePasswordRequest;
import com.ilyas.stockapi.dto.UserRequest;
import com.ilyas.stockapi.dto.UserResponse;
import com.ilyas.stockapi.entity.AppUser;
import com.ilyas.stockapi.exception.InvalidFieldException;
import com.ilyas.stockapi.exception.ConflictException;
import com.ilyas.stockapi.exception.NotFoundException;
import com.ilyas.stockapi.repository.AppUserRepository;
import org.springframework.beans.factory.annotation.Value;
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
    private final boolean demoEnabled;

    public UserService(AppUserRepository userRepository, PasswordEncoder passwordEncoder,
                       @Value("${app.demo.enabled:false}") boolean demoEnabled) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.demoEnabled = demoEnabled;
    }

    // On the public demo, every visitor logs in with the cashier account given in the README: one of
    // them changing its password would lock everybody else out. Called before the attempt is counted
    // (see AuthController), so refused changes don't add up to a login lockout of that account.
    public void refuseSharedDemoAccount(String username) {
        if (demoEnabled && DemoDataLoader.CASHIER_USERNAME.equals(username)) {
            throw new ConflictException("error.user.demoPasswordLocked");
        }
    }

    public Page<UserResponse> find(Pageable pageable) {
        return userRepository.findAll(pageable).map(UserResponse::from);
    }

    @Transactional
    public UserResponse create(UserRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw new ConflictException("error.user.usernameTaken", request.username());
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
            throw new InvalidFieldException("currentPassword", "error.user.currentPasswordIncorrect");
        }
        if (request.newPassword().equals(request.currentPassword())) {
            throw new InvalidFieldException("newPassword", "error.user.newPasswordSame");
        }
        setPassword(user, request.newPassword());
    }

    // An admin sets a new password for someone else, e.g. a cashier who forgot theirs.
    // Their own goes through changeOwnPassword, which asks for the current one.
    @Transactional
    public void resetPassword(Long id, String newPassword, String currentUsername) {
        AppUser user = userRepository.findById(id).orElseThrow(NotFoundException::new);
        if (user.getUsername().equals(currentUsername)) {
            throw new ConflictException("error.user.resetOwnPassword");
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
            throw new ConflictException("error.user.deleteOwnAccount");
        }
        userRepository.delete(user);
    }
}
